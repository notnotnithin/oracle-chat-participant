const oracledb = require('oracledb');
const schema = require('./schema');

async function setupDatabase() {
  let connection;
  try {
    connection = await oracledb.getConnection({
      user: 'system',
      password: 'Sun4646####nuS',
      connectString: 'localhost:1521/XE'
    });

    console.log('Connected to Oracle Database\n');

    // Create tables
    console.log('Creating tables...');
    const statements = schema.split(';').filter(s => s.trim().length > 0);

    for (let sql of statements) {
      try {
        await connection.execute(sql, [], { autoCommit: true });
        const tableName = sql.match(/CREATE TABLE (\w+)/i)?.[1];
        console.log(`Created table: ${tableName}`);
      } catch (err) {
        if (err.errorNum === 955) {
          const tableName = sql.match(/CREATE TABLE (\w+)/i)?.[1];
          console.log(`Table already exists: ${tableName}`);
        } else {
          console.log('Error:', err.message);
        }
      }
    }

    console.log('\nDatabase setup complete!');
    console.log('\nNext steps:');
    console.log('1. Run "npm run insert-data" to populate tables with sample data');
    console.log('2. Use @orachat in VS Code to query your database');
    
  } catch (err) {
    console.error('Error:', err.message);
  } finally {
    if (connection) {
      await connection.close();
    }
  }
}

setupDatabase();