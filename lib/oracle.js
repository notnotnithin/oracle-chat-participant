const Participant = require("./participant");
const DB = require("./db");
const vscode = require("vscode");
const Command = require("./command");
const Editor = require("./editor");

class Oracle extends Participant {
  constructor() {
    super();
    
    this.systemPrompt = `You are a friendly database administrator helping with Oracle database queries. 
IMPORTANT RULES:
1. Generate ONLY ONE executable SQL statement per request
2. Use standard SQL that works with Oracle 11g and later
3. For INSERT operations, generate simple INSERT statements
4. Use subqueries within statements to reference existing data
5. Do NOT use MERGE unless specifically requested
6. Keep queries compatible with older Oracle versions
7. For UPDATE statements with unique constraints: NEVER include the unique constraint column in the SET clause - use it ONLY in the WHERE clause`;
    
    this.db = null;
    this.conn = Editor.getDotEnvValue("DATABASE_URL") || "oracle://localhost:1521/ORCL";
    this.outputFormat = "json";
    this.codeTag = "sql";
    this.queryResults = [];
    
    this.clearErrors();
    this.setDb();
    this.setCommands();

    this.on("sent", ({ stream }) => {
      this.clearErrors();
      
      if (this.codeblocks && this.codeblocks.length > 0) {
        stream.markdown("\n\nI can run these for you. Just click the button below");
        stream.button({
          command: "oracle.run",
          title: vscode.l10n.t("Run This"),
        });
        stream.button({
          command: "oracle.print",
          title: vscode.l10n.t("Edit the SQL"),
        });
      }
    });
  }

  clearErrors() {
    this.error = "";
    this.errorQuery = "";
    this.isDuplicateError = false;
    this.errorTable = null;
    this.constraintColumn = null;
    this.duplicateValue = null;
  }

  async defaultResponse(request, stream) {
    const userPrompt = request.prompt.trim();
    const sqlKeywords = /^(SELECT|INSERT|UPDATE|DELETE|CREATE|DROP|ALTER|TRUNCATE)\s+/i;
    const isDirectSQL = sqlKeywords.test(userPrompt);
    
    if (isDirectSQL) {
      this.codeblocks = [userPrompt];
      stream.markdown("Executing your SQL query...\n");
      stream.markdown("```sql\n" + userPrompt + "\n```");
      return;
    }
    
    try {
      const schema = await this.db.getSchema();
      const isInsertRequest = userPrompt.toLowerCase().match(/\b(add|insert|create)\b/);
      
      let insertGuidance = '';
      if (isInsertRequest) {
        insertGuidance = `
SPECIAL RULES FOR INSERT:
- Before inserting, check if similar records exist using the unique constraints
- For artists, check if name already exists
- For albums, check if SKU already exists  
- For customers, check if email already exists
- If a duplicate might exist, use a slightly different approach or inform the user`;
      }
      
      const prompt = `Please provide help with ${userPrompt}. 
The reference database schema is: ${schema}. 
IMPORTANT: 
- Use ONLY tables and columns from this schema
- Generate ONLY ONE executable SQL statement
- Use standard Oracle SQL compatible with version 11g and later
- For INSERT, use simple INSERT statements with subqueries if needed
- Use sequences for ID generation: (SELECT NVL(MAX(id), 0) + 1 FROM table)
${insertGuidance}`;
      
      await this.send(prompt, stream);
    } catch (err) {
      stream.markdown("I can't find the schema for the database. Please check the connection string with `/conn`");
    }
  }

  setDb() {
    try {
      if (this.db) {
        this.db.close().catch(() => {});
      }
      
      if (this.conn) {
        this.db = new DB(this.conn);
      } else {
        this.db = null;
      }
    } catch (err) {
      this.db = null;
    }
  }

  async setCommands() {
    this.commands.out = Command.selectionCommand("out", ["json", "csv", "text"], (format) => {
      this.outputFormat = format;
      this.emit("report");
    });

    this.commands.fix = Command.createCommand("fix", async (request, stream) => {
        if (this.error && this.errorQuery) {
            const schema = await this.db.getSchema();
            let fixPrompt;
            
            if (this.isDuplicateError) {
            const constraintInfo = this.constraintColumn ? ` on the ${this.constraintColumn} column` : '';
            const uniqueField = this.constraintColumn || 'ID';
            
            fixPrompt = `I tried to INSERT a record but it already exists (duplicate key error in ${this.errorTable}${constraintInfo}). 
        The failed INSERT query was: 
        ${this.errorQuery}

        Please convert this to an UPDATE statement following these CRITICAL rules:
        1. Match the existing record using WHERE ${uniqueField} = value
        2. In the SET clause, DO NOT include the ${uniqueField} column itself
        3. Only update OTHER columns (like NAME, TITLE, etc.) - not the unique constraint column

        Example for ID constraint on ARTISTS:
        If INSERT was: INSERT INTO ARTISTS (NAME, ID) VALUES ('Pink Floyd', 10)
        CORRECT:   UPDATE ARTISTS SET NAME = 'Pink Floyd' WHERE ID = 10
        INCORRECT: UPDATE ARTISTS SET NAME = 'Pink Floyd', ID = 10 WHERE ID = 10

        Database schema: ${schema}

        CRITICAL: Return ONLY the UPDATE statement, no explanations, no markdown code blocks.`;
            } else {
            fixPrompt = `I have a problem with this query: ${this.errorQuery} 
        The exact error is: ${this.error}

        How can I fix this for Oracle Database? Schema: ${schema}

        Return ONLY the fixed SQL statement, no explanations, no markdown.`;
            }
            
            await this.send(fixPrompt, stream);
            
            // CRITICAL FIX: Update the temp/query.sql file with the new fixed query
            // This ensures when user clicks "Run This", it runs the UPDATE, not the old INSERT
            this.emit("fix-generated");
            
            // Clear error state
            this.clearErrors();
            
        } else {
            stream.markdown("I don't have an error to fix. Run some SQL first!");
        }
    });

    this.commands.schema = Command.createCommand("schema", async (request, stream) => {
      const schema = await this.db.getSchema();
      const prompt = `You are a savvy Oracle developer tasked with helping me create the tables and views for my database. Enhance the current schema with tables and views described by "${request.prompt.trim()}". Each table should have a primary key called 'id' that uses a sequence and trigger, and have created_at and updated_at fields that are timestamps defaulting to SYSTIMESTAMP. Each table and view should enhance and extend this schema: ${schema}`;
      await this.send(prompt, stream);
    });

    this.commands.conn = Command.createCommand("conn", async (request, stream) => {
      const prompt = request.prompt.trim();
      
      if (prompt.length > 0) {
        if (prompt.startsWith("oracle://")) {
          this.conn = prompt;
        } else {
          this.conn = `oracle://localhost:1521/${prompt}`;
        }
        
        this.setDb();
        
        try {
          await this.db.getConnection();
          stream.markdown(`Connection string set to \`${this.conn}\`. Connection test successful! You can now run queries against the database.`);
        } catch (err) {
          stream.markdown(`Connection string set to \`${this.conn}\`, but connection test failed: ${err.message}\n\nPlease verify your connection details.`);
        }
      } else {
        stream.markdown(`The current connection is \`${this.conn}\`.\n\nYou can change it by appending the new connection after /conn:\n- Service name only: \`/conn XE\` (connects to localhost:1521/XE)\n- Full URL: \`/conn oracle://username:password@host:port/service\`\n\nExample: \`/conn oracle://system:MyPassword123@localhost:1521/XE\``);
      }
    });

    this.commands.help = Command.showDocsCommand("help", "help.md");

    this.commands.show = Command.createCommand("show", async (request, stream) => {
      const prompt = request.prompt.trim();
      
      if (this.conn) {
        try {
          let md = ["```json"];
          
          if (prompt === "tables" || prompt.trim() === "") {
            let tables = await this.db.getTableList();
            stream.markdown("Here are the tables in the database. You can ask for details about any table using `show [table]`.\n");
            tables.forEach((t) => md.push(t.TABLE_NAME));
            md.push("```");
            stream.markdown(md.join("\n"));
          } else {
            const table = await this.db.getTable(prompt);
            if (table) {
              stream.markdown("Here are details for `" + prompt + "`\n");
              md.push(table);
              md.push("```");
              stream.markdown(md.join("\n"));
            } else {
              stream.markdown("Can't find the table `" + prompt + "`\n");
            }
          }
        } catch (err) {
          stream.markdown("\n\nThere is a problem connecting to the database using `" + this.conn + "`. This could be due to a connection issue, or that you don't have permission to query the tables. You can change the connection using `/conn`.");
        }
      } else {
        stream.markdown("Make sure the connection is set with `/conn` and you pass a table name");
      }
    });
    this.emit("commands-set");
  }

  async run() {
    if (this.codeblocks.length === 0) return [];
    
    const cleanedCodeblocks = this.codeblocks.map(sql => {
      return sql
        .replace(/--.*$/gm, '')
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .trim()
        .replace(/;+$/g, '');
    }).filter(sql => sql.length > 0);
    
    try {
      this.queryResults.length = 0;
      
      for (let cleanedSql of cleanedCodeblocks) {
        const res = await this.db.run(cleanedSql);
        if (res && res.length > 0) {
          this.queryResults.push(res);
        }
      }
      
      if (this.queryResults.length === 1) {
        this.queryResults = this.queryResults[0];
      }
      
      this.emit("report");
    } catch (err) {
      const sql = cleanedCodeblocks.join("\n\n");
      this.error = err.message;
      this.errorQuery = sql;
      this.isDuplicateError = err.isDuplicate || false;
      this.errorTable = err.table || null;
      this.constraintColumn = err.constraintColumn || null;
      
      let helpText = "Copilot does its best but sometimes needs a little help!";
      
      if (this.isDuplicateError) {
        const columnInfo = this.constraintColumn ? ` (${this.constraintColumn} column)` : '';
        helpText = `The record already exists in ${this.errorTable}${columnInfo}. You can:
- Use /fix to convert this to an UPDATE statement
- Manually change the ${this.constraintColumn || 'unique field'} value
- Ask me to "update existing record instead of insert"

IMPORTANT: When updating, the ${this.constraintColumn || 'unique field'} should ONLY be in the WHERE clause, not in the SET clause.`;
      }
      
      const message = `/*
Looks like there's a SQL problem: ${err.message}

${helpText}

You can fix the problem on your own, or try @orachat /fix to see what Copilot has to say.
*/
    
${sql}
`;
      this.emit("query-error", message);
    }
  }
}

module.exports = Oracle;