import { useEffect, useMemo, useState } from "react";

const blankBook = { title: "", author: "", year: "", genre: "" };

async function request(url, options) {
  let response;
  try {
    response = await fetch(url, options);
  } catch {
    throw new Error("Can't reach the books API. Start it with `npm.cmd run api` in a second terminal.");
  }

  const text = await response.text();
  let data;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    throw new Error(
      `The books API returned an invalid response (HTTP ${response.status}). Check that the API server is running.`
    );
  }

  if (!response.ok) {
    throw new Error(
      (data && data.error) ||
        `The books API returned HTTP ${response.status}. Check that the API server is running.`
    );
  }
  if (data === null) {
    throw new Error("The books API returned an empty response. Check that the API server is running.");
  }
  return data;
}

function App() {
  const [books, setBooks] = useState([]);
  const [form, setForm] = useState(blankBook);
  const [editingId, setEditingId] = useState("");
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  async function loadBooks() {
    setError("");
    try {
      setBooks(await request("/books"));
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadBooks();
  }, []);

  const shownBooks = useMemo(() => {
    const words = search.trim().toLowerCase();
    if (!words) return books;
    return books.filter((book) =>
      `${book.title} ${book.author} ${book.genre}`.toLowerCase().includes(words)
    );
  }, [books, search]);

  function changeField(event) {
    const value =
      event.target.name === "author"
        ? event.target.value.replace(/[^\p{L} ]/gu, "")
        : event.target.value;
    setForm({ ...form, [event.target.name]: value });
  }

  function clearForm() {
    setForm(blankBook);
    setEditingId("");
    setError("");
    setMessage("");
  }

  async function saveBook(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    if (!form.title.trim() || !form.author.trim() || !form.genre.trim()) {
      setError("Please fill in the title, author, and genre.");
      return;
    }
    if (!/^[\p{L} ]+$/u.test(form.author.trim())) {
      setError("Author name can only contain letters and spaces.");
      return;
    }
    if (form.year && (!/^\d{1,4}$/.test(form.year) || Number(form.year) > new Date().getFullYear())) {
      setError("Enter a real year, or leave it blank.");
      return;
    }

    try {
      await request(editingId ? `/books/${editingId}` : "/books", {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form)
      });
      await loadBooks();
      setForm(blankBook);
      setEditingId("");
      setMessage(editingId ? "Book updated." : "Book added to your shelf.");
    } catch (saveError) {
      setError(saveError.message);
    }
  }

  async function editBook(id) {
    setError("");
    setMessage("");
    try {
      const book = await request(`/books/${id}`);
      setForm({
        title: book.title,
        author: book.author,
        year: book.year || "",
        genre: book.genre
      });
      setEditingId(id);
      document.getElementById("book-form").scrollIntoView({ behavior: "smooth" });
    } catch (editError) {
      setError(editError.message);
    }
  }

  async function deleteBook(book) {
    if (!window.confirm(`Remove "${book.title}" from your shelf?`)) return;
    setError("");
    setMessage("");
    try {
      await request(`/books/${book.id}`, { method: "DELETE" });
      await loadBooks();
      if (editingId === book.id) {
        setForm(blankBook);
        setEditingId("");
      }
      setMessage("Book removed.");
    } catch (deleteError) {
      setError(deleteError.message);
    }
  }

  return (
    <main className="page">
      <header className="top">
        <div>
          <h1>My Book List</h1>
          <p>Keep track of the books you want to read.</p>
        </div>
        <span className="book-count">{books.length} books</span>
      </header>

      <section className="shelf-area">
        <div className="section-title">
          <h2>Books</h2>
          <label className="search-box">
            <span>Search</span>
            <input
              aria-label="Search books"
              placeholder="Title, author, or genre"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
        </div>

        {error && <p className="notice error" role="alert">{error}</p>}
        {message && <p className="notice success" role="status">{message}</p>}

        {loading ? (
          <p className="empty">Loading books...</p>
        ) : shownBooks.length ? (
          <div className="book-list">
            {shownBooks.map((book) => (
              <article className="book-card" key={book.id}>
                <div className="book-info">
                  <h3>{book.title}</h3>
                  <p>by {book.author}</p>
                  <p>{book.genre}{book.year ? ` · ${book.year}` : ""}</p>
                </div>
                <div className="actions">
                  <button className="text-button" onClick={() => editBook(book.id)}>Edit</button>
                  <button className="text-button remove" onClick={() => deleteBook(book)}>Delete</button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <p className="empty">
            {search ? "No books match your search." : "No books yet. Add one below."}
          </p>
        )}
      </section>

      <section className="add-area" id="book-form">
        <h2>{editingId ? "Edit book" : "Add a book"}</h2>
        <form onSubmit={saveBook}>
          <div className="fields">
            <label>
              Title
              <input name="title" value={form.title} onChange={changeField} placeholder="Book title" maxLength="100" />
            </label>
            <label>
              Author
              <input name="author" value={form.author} onChange={changeField} placeholder="Author name" maxLength="80" />
            </label>
            <label>
              Genre
              <input name="genre" value={form.genre} onChange={changeField} placeholder="Genre" maxLength="40" />
            </label>
            <label>
              Year (optional)
              <input name="year" type="number" min="1" max={new Date().getFullYear()} value={form.year} onChange={changeField} placeholder="Year published" />
            </label>
          </div>
          <div className="form-buttons">
            {editingId && <button className="cancel-button" type="button" onClick={clearForm}>Cancel</button>}
            <button className="add-button" type="submit">{editingId ? "Save changes" : "Add book"}</button>
          </div>
        </form>
      </section>
    </main>
  );
}

export default App;
