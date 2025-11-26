const oracledb = require("oracledb");

// This wraps up database interactions
class DB {
  constructor(conn) {
    this.connectionString = conn;
    this.connection = null;
    // Enable out format to be object instead of array
    oracledb.outFormat = oracledb.OUT_FORMAT_OBJECT;
  }

  async getConnection() {
  if (!this.connection) {
    try {
      // Parse the connection string: oracle://username:password@host:port/servicename
      const url = new URL(this.connectionString);
      
      // Remove leading slash from pathname
      const serviceName = url.pathname.substring(1);
      
      const config = {
        user: decodeURIComponent(url.username),
        password: decodeURIComponent(url.password),
        connectString: `${url.hostname}:${url.port || 1521}/${serviceName}`
      };
      
      console.log('Connecting to Oracle with:', {
        user: config.user,
        host: url.hostname,
        port: url.port || 1521,
        serviceName: serviceName,
        connectString: config.connectString
      });
      
      this.connection = await oracledb.getConnection(config);
      
      console.log('Connected successfully');
    } catch (err) {
      console.error('Connection error:', err.message);
      throw err;
    }
  }
  return this.connection;
}

  async close() {
    if (this.connection) {
      await this.connection.close();
      this.connection = null;
    }
  }

  async getTableList() {
    const conn = await this.getConnection();
    const sql = `SELECT table_name 
                 FROM user_tables 
                 ORDER BY table_name`;
    const result = await conn.execute(sql);
    return result.rows;
  }

  async getSchema() {
    const conn = await this.getConnection();
    const sql = `SELECT 
                   utc.table_name,
                   utc.column_name,
                   utc.data_type,
                   utc.data_length,
                   utc.data_precision,
                   utc.data_scale,
                   utc.nullable,
                   utc.data_default
                 FROM user_tab_columns utc
                 JOIN user_tables ut ON utc.table_name = ut.table_name
                 ORDER BY utc.table_name, utc.column_id`;
    const result = await conn.execute(sql);
    return this.schemaToDDL(result.rows);
  }

  async getTable(name) {
    const conn = await this.getConnection();
    const sql = `SELECT 
                   table_name,
                   column_name,
                   data_type,
                   data_length,
                   data_precision,
                   data_scale,
                   nullable,
                   data_default
                 FROM user_tab_columns
                 WHERE table_name = :tableName
                 ORDER BY column_id`;
    const result = await conn.execute(sql, [name.toUpperCase()]);
    return this.schemaToDDL(result.rows);
  }

  async run(sql) {
    const conn = await this.getConnection();
    
    console.log('DB.run() called with SQL:', sql);
    console.log('SQL type:', sql.trim().toUpperCase().startsWith('SELECT') ? 'SELECT' : 'DML/DDL');
    
    try {
      const isSelect = sql.trim().toUpperCase().startsWith('SELECT');
      
      if (isSelect) {
        console.log('Executing SELECT query...');
        const result = await conn.execute(sql);
        console.log('SELECT result rows:', result.rows?.length || 0);
        return result.rows;
      } else {
        console.log('Executing DML/DDL statement...');
        const result = await conn.execute(sql, [], { autoCommit: true });
        console.log('Rows affected:', result.rowsAffected);
        return result.rowsAffected > 0 ? [{ rowsAffected: result.rowsAffected }] : null;
      }
    } catch (err) {
      console.error('DB.run() error:', {
        errorNum: err.errorNum,
        message: err.message,
        sql: sql
      });
      
      // Enhanced error handling for common Oracle errors
      if (err.errorNum === 1) {
        const constraintMatch = err.message.match(/\(([^)]+)\)/);
        const constraint = constraintMatch ? constraintMatch[1] : 'primary key or unique constraint';
        
        const tableMatch = sql.match(/(?:INSERT INTO|UPDATE)\s+(\w+)/i);
        const table = tableMatch ? tableMatch[1] : 'table';
        
        // Determine constraint column
        let constraintColumn = 'ID';  // Default to ID for most PK violations
        
        if (constraint.toUpperCase().includes('UK_ARTISTS_NAME') || constraint.toUpperCase().includes('NAME')) {
          constraintColumn = 'NAME';
        } else if (constraint.toUpperCase().includes('UK_ALBUMS_SKU') || constraint.toUpperCase().includes('SKU')) {
          constraintColumn = 'SKU';
        } else if (constraint.toUpperCase().includes('UK_') && constraint.toUpperCase().includes('EMAIL')) {
          constraintColumn = 'EMAIL';
        } else if (constraint.toUpperCase().includes('PK_')) {
          constraintColumn = 'ID';
        }
        
        console.log('Duplicate key error:', { constraint, table, constraintColumn });
        
        const error = new Error(
          `Duplicate key violation: A record with this ${constraintColumn} already exists in ${table}. ` +
          `Use /fix to convert to UPDATE, or change the ${constraintColumn} value.`
        );
        error.errorNum = 1;
        error.isDuplicate = true;
        error.table = table;
        error.constraintColumn = constraintColumn;
        throw error;
      } else if (err.errorNum === 2291) {
        // ORA-02291: parent key not found
        throw new Error(
          `Foreign key constraint violation: The referenced parent record doesn't exist. ` +
          `Make sure to insert parent records first (e.g., artist before album).`
        );
        
      } else if (err.errorNum === 2292) {
        // ORA-02292: child records exist
        throw new Error(
          `Cannot delete: This record has dependent child records. ` +
          `Delete or update child records first.`
        );
        
      } else if (err.errorNum === 1400) {
        // ORA-01400: cannot insert NULL
        const columnMatch = err.message.match(/"([^"]+)"/);
        const column = columnMatch ? columnMatch[1] : 'a required column';
        throw new Error(
          `Missing required value: Column ${column} cannot be NULL. ` +
          `Please provide a value for this field.`
        );
      }
      throw err;
    }
  }

  schemaToDDL(schema) {
    const tables = {};
    for (let row of schema) {
      const tableName = row.TABLE_NAME;
      if (!tables[tableName]) {
        tables[tableName] = [];
      }
      tables[tableName].push(row);
    }

    const out = [];
    const tableNames = Object.keys(tables);
    
    for (let table of tableNames) {
      const sql = [`CREATE TABLE ${table} (\n`];
      const cols = tables[table];
      
      for (let i = 0; i < cols.length; i++) {
        const c = cols[i];
        let colSql = `  ${c.COLUMN_NAME} ${c.DATA_TYPE}`;
        
        // Add precision and scale for numeric types
        if (c.DATA_TYPE === 'NUMBER' && c.DATA_PRECISION) {
          if (c.DATA_SCALE > 0) {
            colSql += `(${c.DATA_PRECISION},${c.DATA_SCALE})`;
          } else {
            colSql += `(${c.DATA_PRECISION})`;
          }
        } else if (c.DATA_TYPE === 'VARCHAR2' || c.DATA_TYPE === 'CHAR') {
          colSql += `(${c.DATA_LENGTH})`;
        }
        
        // Add NOT NULL constraint
        if (c.NULLABLE === 'N') {
          colSql += ' NOT NULL';
        }
        
        // Add default value
        if (c.DATA_DEFAULT) {
          colSql += ` DEFAULT ${c.DATA_DEFAULT.trim()}`;
        }
        
        // Add comma if not the last column
        if (i < cols.length - 1) {
          colSql += ',';
        }
        
        colSql += '\n';
        sql.push(colSql);
      }
      
      sql.push(');');
      out.push(sql.join(''));
    }
    
    return out.join('\n\n');
  }
}

module.exports = DB;