const oracledb = require('oracledb');

async function dropDatabase() {
  let connection;
  try {
    connection = await oracledb.getConnection({
      user: 'system',
      password: 'Sun4646####nuS',
      connectString: 'localhost:1521/XE'
    });

    console.log('Connected to Oracle Database\n');
    console.log('Dropping tables...\n');

    // Drop tables in reverse order of dependencies (child tables first)
    const dropStatements = [
      'DROP TABLE invoice_lines CASCADE CONSTRAINTS',
      'DROP TABLE invoices CASCADE CONSTRAINTS',
      'DROP TABLE playlists_tracks CASCADE CONSTRAINTS',
      'DROP TABLE sales CASCADE CONSTRAINTS',
      'DROP TABLE tracks CASCADE CONSTRAINTS',
      'DROP TABLE albums CASCADE CONSTRAINTS',
      'DROP TABLE artists CASCADE CONSTRAINTS',
      'DROP TABLE playlists CASCADE CONSTRAINTS',
      'DROP TABLE customers CASCADE CONSTRAINTS',
      'DROP TABLE employees CASCADE CONSTRAINTS',
      'DROP TABLE genres CASCADE CONSTRAINTS',
      'DROP TABLE media_types CASCADE CONSTRAINTS'
    ];

    for (let sql of dropStatements) {
      try {
        await connection.execute(sql, [], { autoCommit: true });
        const tableName = sql.match(/DROP TABLE (\w+)/i)?.[1];
        console.log(`Dropped table: ${tableName}`);
      } catch (err) {
        if (err.errorNum === 942) {
          // ORA-00942: table or view does not exist
          const tableName = sql.match(/DROP TABLE (\w+)/i)?.[1];
          console.log(`Table does not exist: ${tableName}`);
        } else {
          console.log('Error:', err.message);
        }
      }
    }

    console.log('\nAll tables dropped successfully!');
    console.log('\nNext steps:');
    console.log('1. Run "npm run setup-db" to recreate tables with new schema');
    console.log('2. Run "npm run insert-data" to populate with sample data');
    
  } catch (err) {
    console.error('Error:', err.message);
  } finally {
    if (connection) {
      await connection.close();
    }
  }
}

dropDatabase();