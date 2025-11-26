# The Chat DBA for Oracle

This is an experimental chat participant that uses Copilot to query your Oracle database.

## Step 1: Create a .env file if you don't have one

This extension looks for a `.env` file in your project root, which should have a `DATABASE_URL` setting, pointing toward the database you want to use. For example:

```
DATABASE_URL="oracle://username:password@localhost:1521/ORCL"
```

## Step 2: Tell Copilot what you want to see

The entire `public` schema of your database will be loaded up to Copilot for each query. _This is only for the prompt_; we're not storing anything.

The query can be plain English, like so (using the ORCL database):

```
@orachat Show all movies in the 'Sci-Fi' category
```

The names of the tables and any literal values should be cased properly and accurately named, otherwise Copilot will hallucinate the returns to best fit what you need.

Using the prompt above, you should see a message explaining the query and some actual SQL:

```sql
SELECT actor.actor_id, actor.first_name, actor.last_name
FROM actor
JOIN film_actor ON actor.actor_id = film_actor.actor_id
JOIN film_category ON film_actor.film_id = film_category.film_id
JOIN category ON film_category.category_id = category.category_id
WHERE category.name = 'Sci-Fi';
```

This is an actual Copilot response, and it was able to be this accurate because we sent along the schema in the background.

Let's do another one, looking for albums by AC/DC:

```
@orachat show all albums by 'AC/DC'
```

Copilot's response:

```sql
SELECT album.title
FROM album
JOIN artist ON album.artist_id = artist.artist_id
WHERE artist.name = 'AC/DC';
```

## More Than Queries, Though

You can have copilot do all kinds of thing with your database schema. Need a repository for a given table (yeah, I know, just go with it):

```
@orachat create a repository for the albums table using Spring Boot and JPA
```

And you should see something like this:

```java
// Album Entity
import jakarta.persistence.*;

@Entity
@Table(name = "ALBUMS")
public class Album {
    @Id
    @GeneratedValue(strategy = GenerationType.SEQUENCE, generator = "album_seq")
    @SequenceGenerator(name = "album_seq", sequenceName = "ALBUM_SEQ", allocationSize = 1)
    @Column(name = "ALBUM_ID")
    private Long id;
    
    @Column(name = "TITLE")
    private String title;
    
    @Column(name = "ARTIST_ID")
    private Long artistId;
    
    @Column(name = "SKU")
    private String sku;
    
    // Getters and Setters
    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    
    public Long getArtistId() { return artistId; }
    public void setArtistId(Long artistId) { this.artistId = artistId; }
    
    public String getSku() { return sku; }
    public void setSku(String sku) { this.sku = sku; }
}

// Album Repository
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface AlbumRepository extends JpaRepository<Album, Long> {
    // Custom query methods can be added here
}

// Album Service
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import java.util.List;
import java.util.Optional;

@Service
public class AlbumService {
    @Autowired
    private AlbumRepository albumRepository;
    
    public Album addAlbum(String title, Long artistId, String sku) {
        Album album = new Album();
        album.setTitle(title);
        album.setArtistId(artistId);
        album.setSku(sku);
        return albumRepository.save(album);
    }
    
    public List<Album> getAllAlbums() {
        return albumRepository.findAll();
    }
    
    public Optional<Album> getAlbumById(Long id) {
        return albumRepository.findById(id);
    }
    
    public Album updateAlbum(Long id, String title, Long artistId, String sku) {
        Album album = albumRepository.findById(id)
            .orElseThrow(() -> new RuntimeException("Album not found"));
        album.setTitle(title);
        album.setArtistId(artistId);
        album.setSku(sku);
        return albumRepository.save(album);
    }
    
    public void deleteAlbum(Long id) {
        albumRepository.deleteById(id);
    }
}
```

Don't want inline SQL? Ask Copilot to build you a query builder:

```
@orachat I need a class that wraps the tables and helps build SQL queries using Spring Boot and JPA. Show examples for all tables.
```

Notice that I needed to provide explicit directions for language and also that it's for all the tables. You should see something like this:

```java
// Generic Repository Base Class
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.repository.NoRepositoryBean;

@NoRepositoryBean
public interface BaseRepository<T, ID> extends JpaRepository<T, ID>, JpaSpecificationExecutor<T> {
}

// Query Builder Helper
import org.springframework.data.jpa.domain.Specification;
import jakarta.persistence.criteria.CriteriaBuilder;
import jakarta.persistence.criteria.CriteriaQuery;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;
import java.util.ArrayList;
import java.util.List;

public class QueryBuilder<T> {
    private List<Specification<T>> specifications = new ArrayList<>();
    
    public QueryBuilder<T> where(String field, Object value) {
        specifications.add((root, query, cb) -> cb.equal(root.get(field), value));
        return this;
    }
    
    public QueryBuilder<T> like(String field, String value) {
        specifications.add((root, query, cb) -> cb.like(root.get(field), "%" + value + "%"));
        return this;
    }
    
    public Specification<T> build() {
        return (root, query, cb) -> {
            Predicate[] predicates = specifications.stream()
                .map(spec -> spec.toPredicate(root, query, cb))
                .toArray(Predicate[]::new);
            return cb.and(predicates);
        };
    }
}

// Example usage for Album table
@Service
public class AlbumQueryService {
    @Autowired
    private AlbumRepository albumRepository;
    
    public List<Album> findAlbumsByTitle(String title) {
        QueryBuilder<Album> qb = new QueryBuilder<>();
        return albumRepository.findAll(qb.like("title", title).build());
    }
    
    public List<Album> findAlbumsByArtist(Long artistId) {
        QueryBuilder<Album> qb = new QueryBuilder<>();
        return albumRepository.findAll(qb.where("artistId", artistId).build());
    }
}
```

## Specific Extension Commands

You can save time and typing by using slash commands when asking `@orachat` for help. Here are a few:

 - `/conn` will prompt you for the new connection string.
 - `/out` will set the format of your results to `csv`, `json`, or `text` (ascii table)
 - `/show` shows a list of your tables in the chat window.
 - `/show [table]` will show the details of the table.
 - `/schema` helps you build your database, either starting from scratch or extending your current schema.
 - `/fix` Have a SQL error you need help with? Try using `/fix`.


## Help and Issues

Have an issue or need to report a bug? Help is always appreciated!