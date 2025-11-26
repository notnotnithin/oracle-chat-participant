module.exports = `CREATE TABLE invoices(
  billing_city VARCHAR2(100),
  customer_id NUMBER(10) NOT NULL,
  id NUMBER(10) NOT NULL,
  billing_address VARCHAR2(200),
  billing_country VARCHAR2(100),
  total NUMBER(10,2) NOT NULL,
  invoice_date TIMESTAMP NOT NULL,
  billing_postal_code VARCHAR2(20),
  billing_state VARCHAR2(100),
  CONSTRAINT pk_invoices PRIMARY KEY (id)
);

CREATE TABLE invoice_lines(
  quantity NUMBER(10) NOT NULL,
  invoice_id NUMBER(10) NOT NULL,
  id NUMBER(10) NOT NULL,
  unit_price NUMBER(10,2) NOT NULL,
  track_id NUMBER(10) NOT NULL,
  CONSTRAINT pk_invoice_lines PRIMARY KEY (id)
);

CREATE TABLE employees(
  reports_to NUMBER(10),
  phone VARCHAR2(50),
  email VARCHAR2(100) NOT NULL,
  last_name VARCHAR2(100) NOT NULL,
  state VARCHAR2(100),
  postal_code VARCHAR2(20),
  country VARCHAR2(100),
  id NUMBER(10) NOT NULL,
  title VARCHAR2(100),
  hire_date TIMESTAMP,
  city VARCHAR2(100),
  fax VARCHAR2(50),
  first_name VARCHAR2(100) NOT NULL,
  address VARCHAR2(200),
  birth_date TIMESTAMP,
  CONSTRAINT pk_employees PRIMARY KEY (id),
  CONSTRAINT uk_employees_email UNIQUE (email)
);

CREATE TABLE tracks(
  composer VARCHAR2(200),
  bytes NUMBER(15),
  unit_price NUMBER(10,2) NOT NULL,
  milliseconds NUMBER(15) NOT NULL,
  album_id NUMBER(10) NOT NULL,
  id NUMBER(10) NOT NULL,
  media_type_id NUMBER(10) NOT NULL,
  name VARCHAR2(200) NOT NULL,
  genre_id NUMBER(10),
  CONSTRAINT pk_tracks PRIMARY KEY (id)
);

CREATE TABLE media_types(
  id NUMBER(10) NOT NULL,
  name VARCHAR2(100) NOT NULL,
  CONSTRAINT pk_media_types PRIMARY KEY (id),
  CONSTRAINT uk_media_types_name UNIQUE (name)
);

CREATE TABLE artists(
  name VARCHAR2(200) NOT NULL,
  id NUMBER(10) NOT NULL,
  CONSTRAINT pk_artists PRIMARY KEY (id),
  CONSTRAINT uk_artists_name UNIQUE (name)
);

CREATE TABLE albums(
  title VARCHAR2(200) NOT NULL,
  id NUMBER(10) NOT NULL,
  artist_id NUMBER(10) NOT NULL,
  sku VARCHAR2(50) NOT NULL,
  CONSTRAINT pk_albums PRIMARY KEY (id),
  CONSTRAINT uk_albums_sku UNIQUE (sku)
);

CREATE TABLE playlists_tracks(
  playlist_id NUMBER(10) NOT NULL,
  track_id NUMBER(10) NOT NULL,
  CONSTRAINT pk_playlists_tracks PRIMARY KEY (playlist_id, track_id)
);

CREATE TABLE sales(
  unit_price NUMBER(10,2),
  invoice_date TIMESTAMP,
  album_title VARCHAR2(200),
  media_type VARCHAR2(100),
  track_name VARCHAR2(200),
  customer_name VARCHAR2(200),
  invoice_id NUMBER(10),
  customer_company VARCHAR2(200),
  quantity NUMBER(10),
  composer VARCHAR2(200)
);

CREATE TABLE customers(
  support_rep_id NUMBER(10),
  address VARCHAR2(200),
  fax VARCHAR2(50),
  phone VARCHAR2(50),
  email VARCHAR2(100) NOT NULL,
  first_name VARCHAR2(100) NOT NULL,
  last_name VARCHAR2(100) NOT NULL,
  postal_code VARCHAR2(20),
  state VARCHAR2(100),
  company VARCHAR2(200),
  id NUMBER(10) NOT NULL,
  city VARCHAR2(100),
  country VARCHAR2(100),
  CONSTRAINT pk_customers PRIMARY KEY (id),
  CONSTRAINT uk_customers_email UNIQUE (email)
);

CREATE TABLE playlists(
  id NUMBER(10) NOT NULL,
  name VARCHAR2(200) NOT NULL,
  CONSTRAINT pk_playlists PRIMARY KEY (id),
  CONSTRAINT uk_playlists_name UNIQUE (name)
);

CREATE TABLE genres(
  name VARCHAR2(100) NOT NULL,
  id NUMBER(10) NOT NULL,
  CONSTRAINT pk_genres PRIMARY KEY (id),
  CONSTRAINT uk_genres_name UNIQUE (name)
);`;