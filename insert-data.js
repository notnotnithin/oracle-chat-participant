const oracledb = require('oracledb');

async function insertData() {
  let connection;
  try {
    connection = await oracledb.getConnection({
      user: 'system',
      password: 'Sun4646####nuS',
      connectString: 'localhost:1521/XE'
    });

    console.log('Connected to Oracle Database\n');
    console.log('Inserting data...\n');

    const insertStatements = [
      // Artists
      `INSERT INTO artists (id, name) VALUES (1, 'AC/DC')`,
      `INSERT INTO artists (id, name) VALUES (2, 'Accept')`,
      
      // Albums
      `INSERT INTO albums (id, title, artist_id, sku) VALUES (1, 'For Those About To Rock', 1, 'ALB-001')`,
      `INSERT INTO albums (id, title, artist_id, sku) VALUES (2, 'Balls to the Wall', 2, 'ALB-002')`,
      
      // Genres
      `INSERT INTO genres (id, name) VALUES (1, 'Rock')`,
      `INSERT INTO genres (id, name) VALUES (2, 'Metal')`,
      
      // Media Types
      `INSERT INTO media_types (id, name) VALUES (1, 'MPEG audio file')`,
      `INSERT INTO media_types (id, name) VALUES (2, 'Protected AAC audio file')`,
      
      // Tracks
      `INSERT INTO tracks (id, name, album_id, media_type_id, genre_id, composer, milliseconds, bytes, unit_price) 
       VALUES (1, 'For Those About To Rock', 1, 1, 1, 'Angus Young, Malcolm Young, Brian Johnson', 343719, 11170334, 0.99)`,
      `INSERT INTO tracks (id, name, album_id, media_type_id, genre_id, composer, milliseconds, bytes, unit_price) 
       VALUES (2, 'Balls to the Wall', 2, 2, 2, 'Wolf Hoffmann', 342562, 5510424, 0.99)`,
      
      // Employees
      `INSERT INTO employees (id, last_name, first_name, title, reports_to, birth_date, hire_date, address, city, state, country, postal_code, phone, fax, email) 
       VALUES (1, 'Adams', 'Andrew', 'General Manager', NULL, TO_TIMESTAMP('1962-02-18', 'YYYY-MM-DD'), TO_TIMESTAMP('2002-08-14', 'YYYY-MM-DD'), '11120 Jasper Ave NW', 'Edmonton', 'AB', 'Canada', 'T5K 2N1', '+1 (780) 428-9482', '+1 (780) 428-3457', 'andrew@chinookcorp.com')`,
      `INSERT INTO employees (id, last_name, first_name, title, reports_to, birth_date, hire_date, address, city, state, country, postal_code, phone, fax, email) 
       VALUES (2, 'Edwards', 'Nancy', 'Sales Manager', 1, TO_TIMESTAMP('1958-12-08', 'YYYY-MM-DD'), TO_TIMESTAMP('2002-05-01', 'YYYY-MM-DD'), '825 8 Ave SW', 'Calgary', 'AB', 'Canada', 'T2P 2T3', '+1 (403) 262-3443', '+1 (403) 262-3322', 'nancy@chinookcorp.com')`,
      
      // Customers
      `INSERT INTO customers (id, first_name, last_name, company, address, city, state, country, postal_code, phone, fax, email, support_rep_id) 
       VALUES (1, 'Luís', 'Gonçalves', 'Embraer', 'Av. Brigadeiro Faria Lima, 2170', 'São Paulo', 'SP', 'Brazil', '01452-000', '+55 (11) 3055-3278', '+55 (11) 3055-8131', 'luisg@embraer.com.br', 1)`,
      `INSERT INTO customers (id, first_name, last_name, address, city, country, postal_code, phone, email, support_rep_id) 
       VALUES (2, 'Leonie', 'Köhler', 'Theodor-Heuss-Straße 34', 'Stuttgart', 'Germany', '70174', '+49 0711 2842222', 'leonekohler@surfeu.de', 2)`,
      
      // Invoices
      `INSERT INTO invoices (id, customer_id, invoice_date, billing_address, billing_city, billing_state, billing_country, billing_postal_code, total) 
       VALUES (1, 1, TO_TIMESTAMP('2009-01-01', 'YYYY-MM-DD'), 'Av. Brigadeiro Faria Lima, 2170', 'São Paulo', 'SP', 'Brazil', '01452-000', 3.96)`,
      `INSERT INTO invoices (id, customer_id, invoice_date, billing_address, billing_city, billing_country, billing_postal_code, total) 
       VALUES (2, 2, TO_TIMESTAMP('2009-01-02', 'YYYY-MM-DD'), 'Theodor-Heuss-Straße 34', 'Stuttgart', 'Germany', '70174', 1.98)`,
      
      // Invoice Lines
      `INSERT INTO invoice_lines (id, invoice_id, track_id, unit_price, quantity) VALUES (1, 1, 1, 0.99, 2)`,
      `INSERT INTO invoice_lines (id, invoice_id, track_id, unit_price, quantity) VALUES (2, 1, 2, 0.99, 2)`,
      `INSERT INTO invoice_lines (id, invoice_id, track_id, unit_price, quantity) VALUES (3, 2, 1, 0.99, 1)`,
      `INSERT INTO invoice_lines (id, invoice_id, track_id, unit_price, quantity) VALUES (4, 2, 2, 0.99, 1)`,
      
      // Playlists
      `INSERT INTO playlists (id, name) VALUES (1, 'Music')`,
      `INSERT INTO playlists (id, name) VALUES (2, 'Movies')`,
      
      // Playlists Tracks
      `INSERT INTO playlists_tracks (playlist_id, track_id) VALUES (1, 1)`,
      `INSERT INTO playlists_tracks (playlist_id, track_id) VALUES (1, 2)`,
      `INSERT INTO playlists_tracks (playlist_id, track_id) VALUES (2, 1)`,
      `INSERT INTO playlists_tracks (playlist_id, track_id) VALUES (2, 2)`,
      
      // Sales (derived data for reporting)
      `INSERT INTO sales (invoice_id, customer_name, customer_company, invoice_date, album_title, track_name, composer, media_type, quantity, unit_price) 
       VALUES (1, 'Luís Gonçalves', 'Embraer', TO_TIMESTAMP('2009-01-01', 'YYYY-MM-DD'), 'For Those About To Rock', 'For Those About To Rock', 'Angus Young, Malcolm Young, Brian Johnson', 'MPEG audio file', 2, 0.99)`,
      `INSERT INTO sales (invoice_id, customer_name, customer_company, invoice_date, album_title, track_name, composer, media_type, quantity, unit_price) 
       VALUES (2, 'Leonie Köhler', NULL, TO_TIMESTAMP('2009-01-02', 'YYYY-MM-DD'), 'Balls to the Wall', 'Balls to the Wall', 'Wolf Hoffmann', 'Protected AAC audio file', 1, 0.99)`
    ];

    let successCount = 0;
    for (let sql of insertStatements) {
      try {
        await connection.execute(sql, [], { autoCommit: true });
        successCount++;
        const tableName = sql.match(/INSERT INTO (\w+)/i)?.[1];
        console.log(`Inserted into ${tableName}`);
      } catch (err) {
        if (err.errorNum === 1) {
          // Unique constraint violation - record already exists
          const tableName = sql.match(/INSERT INTO (\w+)/i)?.[1];
          console.log(`Record already exists in ${tableName}`);
        } else {
          console.log('Error:', err.message);
        }
      }
    }

    console.log(`\nCompleted! ${successCount} records inserted successfully`);
    
  } catch (err) {
    console.error('Error:', err.message);
  } finally {
    if (connection) {
      await connection.close();
    }
  }
}

insertData();