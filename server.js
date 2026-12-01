import { createServer } from "node:http";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { randomUUID } from "node:crypto";

const folder = path.dirname(fileURLToPath(import.meta.url));
const booksFile = path.join(folder, "books.json");
const port = 3001;

function readBooks() {
  return JSON.parse(readFileSync(booksFile, "utf8"));
}

function saveBooks(books) {
  writeFileSync(booksFile, `${JSON.stringify(books, null, 2)}\n`);
}

function send(response, status, data) {
  response.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  response.end(JSON.stringify(data));
}

function readBody(request) {
  return new Promise((resolve, reject) => {
    let text = "";
    request.on("data", (chunk) => {
      text += chunk;
    });
    request.on("end", () => {
      try {
        resolve(JSON.parse(text));
      } catch {
        reject(new Error("Please send valid JSON."));
      }
    });
    request.on("error", reject);
  });
}

function validBook(book) {
  return (
    book &&
    typeof book.title === "string" &&
    book.title.trim() &&
    typeof book.author === "string" &&
    book.author.trim() &&
    typeof book.genre === "string" &&
    book.genre.trim() &&
    (book.year === "" ||
      book.year === undefined ||
      (Number.isInteger(Number(book.year)) &&
        Number(book.year) >= 1 &&
        Number(book.year) <= new Date().getFullYear()))
  );
}

const server = createServer(async (request, response) => {
  const url = new URL(request.url, `http://${request.headers.host}`);
  const parts = url.pathname.split("/").filter(Boolean);

  if (parts[0] !== "books" || parts.length > 2) {
    send(response, 404, { error: "Endpoint not found." });
    return;
  }

  try {
    const books = readBooks();
    const id = parts[1];

    if (request.method === "GET" && !id) {
      send(response, 200, books);
      return;
    }

    if (request.method === "GET" && id) {
      const book = books.find((item) => item.id === id);
      send(response, book ? 200 : 404, book || { error: "Book not found." });
      return;
    }

    if (request.method === "POST" && !id) {
      const details = await readBody(request);
      if (!validBook(details)) {
        send(response, 400, { error: "Add a title, author, genre, and a valid year." });
        return;
      }
      const book = {
        id: randomUUID(),
        title: details.title.trim(),
        author: details.author.trim(),
        year: details.year ? Number(details.year) : "",
        genre: details.genre.trim()
      };
      books.push(book);
      saveBooks(books);
      send(response, 201, book);
      return;
    }

    if (request.method === "PUT" && id) {
      const index = books.findIndex((item) => item.id === id);
      if (index === -1) {
        send(response, 404, { error: "Book not found." });
        return;
      }
      const details = await readBody(request);
      if (!validBook(details)) {
        send(response, 400, { error: "Add a title, author, genre, and a valid year." });
        return;
      }
      books[index] = {
        id,
        title: details.title.trim(),
        author: details.author.trim(),
        year: details.year ? Number(details.year) : "",
        genre: details.genre.trim()
      };
      saveBooks(books);
      send(response, 200, books[index]);
      return;
    }

    if (request.method === "DELETE" && id) {
      const index = books.findIndex((item) => item.id === id);
      if (index === -1) {
        send(response, 404, { error: "Book not found." });
        return;
      }
      books.splice(index, 1);
      saveBooks(books);
      send(response, 200, { message: "Book deleted." });
      return;
    }

    send(response, 404, { error: "Endpoint not found." });
  } catch (error) {
    if (error.message === "Please send valid JSON.") {
      send(response, 400, { error: error.message });
      return;
    }
    console.error(error);
    send(response, 500, { error: "Something went wrong on the server." });
  }
});

server.listen(port, () => {
  console.log(`Books API is running at http://localhost:${port}`);
});
