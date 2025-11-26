const vscode = require("vscode");
const { EventEmitter } = require("events");

class Participant extends EventEmitter {
  constructor() {
    super();
    this.systemPrompt = "You are a friendly participant in a chat. You have been asked to provide some information.";
    this.commands = {};
    this.codeblocks = [];
    this.codeTag = "js";
    this.response = "";
  }

  async defaultResponse(request, stream) {
    return this.send(request.prompt, stream);
  }

  parseBlocks() {
    if (!this.response) {
        this.codeblocks = [];
        return;
    }
    
    const regex = new RegExp("```" + this.codeTag + "\\s*([\\s\\S]*?)```", "gm");
    const matches = [...this.response.matchAll(regex)];
    
    if (matches.length > 0) {
        this.codeblocks = matches.map((match) => match[1].trim());
    } else {
        // If no code blocks found, check if the response looks like raw SQL
        const trimmedResponse = this.response.trim();
        if (trimmedResponse.match(/^\s*(SELECT|INSERT|UPDATE|DELETE|CREATE|DROP|ALTER)/i)) {
        // This looks like raw SQL without code blocks
        this.codeblocks = [trimmedResponse];
        } else {
        // Try to extract any SQL-like statements
        const sqlPattern = /((?:SELECT|INSERT|UPDATE|DELETE|CREATE|DROP|ALTER)[\s\S]*?(?:;|$))/gi;
        const sqlMatches = [...this.response.matchAll(sqlPattern)];
        if (sqlMatches.length > 0) {
            this.codeblocks = sqlMatches.map(m => m[1].trim().replace(/;+$/, ''));
        } else {
            this.codeblocks = [];
        }
        }
    }  
    console.log('Parsed codeblocks:', this.codeblocks);
  }

  async send(prompt, stream) {
    this.response = "";
    
    const messages = [
      vscode.LanguageModelChatMessage.User(this.systemPrompt),
      vscode.LanguageModelChatMessage.User(prompt),
    ];

    const [model] = await vscode.lm.selectChatModels({
      vendor: "copilot",
      family: "gpt-4o",
    });

    const chatResponse = await model.sendRequest(
      messages,
      {},
      new vscode.CancellationTokenSource().token
    );

    for await (const fragment of chatResponse.text) {
      this.response += fragment;
      stream.markdown(fragment);
    }

    this.parseBlocks();
  }

  async handle(request, context, stream, token) {
    const prompt = request.prompt.trim();
    const command = request.command;

    if (prompt === "" && !command) {
      const helpCommand = this.commands.help;
      return helpCommand.handler(request, stream, token);
    }

    const foundCommand = this.commands[request.command];
    if (foundCommand) {
      await foundCommand.handler(request, stream, token);
      this.emit("sent", { stream });
    } else {
      await this.defaultResponse(request, stream, token);
      this.emit("sent", { stream });
    }
  }
}

module.exports = Participant;