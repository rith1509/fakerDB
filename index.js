import express from 'express';
import { faker } from '@faker-js/faker';
import mysql from 'mysql2';
import path from 'path';
import methodOverride from 'method-override';

// --------------- APP & DB SETUP ---------------
const app = express();
const port = 3000;

app.set("view engine", "ejs");
app.set("views", path.join(process.cwd(), "views"));

// Middlewares to parse form data and use PATCH requests
app.use(express.urlencoded({ extended: true }));
app.use(methodOverride('_method'));

const connection = mysql.createConnection({
    host: 'localhost',
    user: 'root',
    database: 'app',
    password: 'rith@2020#~|', // Replace with your password
});

// --------------- CORE ROUTES ---------------

// Route to fetch and show the total number of users (Homepage)
app.get("/", (req, res) => {
    const q = 'SELECT COUNT(*) AS user_count FROM user';
    connection.query(q, (err, result) => {
        if (err) {
            console.error("Database query error:", err);
            return res.status(500).send("A database error occurred.");
        }
        const count = result[0].user_count;
        res.render("home", { count: count });
    });
});

// Route to seed the database with 100 fake users
app.get("/seed", (req, res) => {
    const getRandomUser = () => [
        faker.string.uuid(),
        faker.internet.username(),
        faker.internet.email(),
        faker.internet.password(),
    ];

    const data = [];
    for (let i = 0; i < 100; i++) {
        data.push(getRandomUser());
    }

    const q = "INSERT INTO user (id, username, email, password) VALUES ?";
    connection.query(q, [data], (err, result) => {
        if (err) {
            console.error("Database seeding error:", err);
            return res.status(500).send("Error seeding the database.");
        }
        console.log("Inserted rows:", result.affectedRows);
        res.redirect("/");
    });
});

// Route to fetch and show all users
app.get("/user", (req, res) => {
    const q = 'SELECT * FROM user';
    connection.query(q, (err, data) => {
        if (err) {
            console.error("Database query error:", err);
            return res.status(500).send("A database error occurred.");
        }
        res.render("users", { data });
    });
});

// --------------- ROUTES FOR EDITING A USER ---------------

// 1. GET route to show the edit form
app.get("/user/:id/edit", (req, res) => {
    const { id } = req.params;
    const q = 'SELECT * FROM user WHERE id = ?';

    connection.query(q, [id], (err, result) => {
        if (err || result.length === 0) {
            console.error("User not found or DB error:", err);
            return res.status(404).send("User not found.");
        }
        const user = result[0];
        res.render("edit", { user });
    });
});

// 2. PATCH route to update the username in the database
app.patch("/user/:id", (req, res) => {
    const { id } = req.params;
    const { username: newUsername, password } = req.body;

    const getUserQuery = 'SELECT * FROM user WHERE id = ?';
    connection.query(getUserQuery, [id], (err, result) => {
        if (err || result.length === 0) {
            return res.status(404).send("User not found.");
        }

        const user = result[0];
        const storedPassword = user.password;

        if (password === storedPassword) {
            const updateQuery = 'UPDATE user SET username = ? WHERE id = ?';
            connection.query(updateQuery, [newUsername, id], (err, updateResult) => {
                if (err) {
                    return res.status(500).send("Failed to update username.");
                }
                res.redirect("/user");
            });
        } else {
            res.render("edit", { user, error: "Incorrect password. Please try again." });
        }
    });
});

// --------------- HOMEWORK TASK ROUTES ---------------

// GET route to show the form for adding a new user
app.get("/user/new", (req, res) => {
    res.render("new");
});

// POST route to add a new user to the DB
app.post("/user", (req, res) => {
    const { username, email, password } = req.body;
    const id = faker.string.uuid();
    const q = 'INSERT INTO user (id, username, email, password) VALUES (?, ?, ?, ?)';
    
    connection.query(q, [id, username, email, password], (err, result) => {
        if (err) {
            console.error("Failed to insert new user:", err);
            return res.status(500).send("Failed to create new user.");
        }
        res.redirect("/user");
    });
});

// GET route to show the secure delete form
app.get("/user/delete", (req, res) => {
    res.render("delete-form");
});

// POST route to handle secure deletion
app.post("/user/delete", (req, res) => {
    const { email, password } = req.body;
    
    const findUserQuery = 'SELECT * FROM user WHERE email = ?';
    connection.query(findUserQuery, [email], (err, result) => {
        if (err || result.length === 0) {
            return res.render("delete-form", { error: "Email not found." });
        }

        const user = result[0];
        if (user.password !== password) {
            return res.render("delete-form", { error: "Incorrect password." });
        }

        const deleteQuery = 'DELETE FROM user WHERE id = ?';
        connection.query(deleteQuery, [user.id], (delErr, delResult) => {
            if (delErr) {
                return res.status(500).send("Failed to delete user.");
            }
            res.redirect("/user");
        });
    });
});

// ******************************************************
// ** ✨ NEW ROUTES FOR CONFIRM-DELETE WORKFLOW ✨ **
// ******************************************************

// GET route to show the confirmation delete page
app.get("/user/:id/delete", (req, res) => {
    const { id } = req.params;
    const q = 'SELECT * FROM user WHERE id = ?';
    connection.query(q, [id], (err, result) => {
        if (err || result.length === 0) {
            return res.status(404).send("User not found.");
        }
        const user = result[0];
        res.render("confirm-delete", { user });
    });
});

// DELETE route to handle the final deletion
app.delete("/user/:id", (req, res) => {
    const { id } = req.params;
    const { password } = req.body;

    const getUserQuery = 'SELECT * FROM user WHERE id = ?';
    connection.query(getUserQuery, [id], (err, result) => {
        if (err || result.length === 0) {
            return res.status(404).send("User not found.");
        }

        const user = result[0];
        if (user.password !== password) {
            // If password is wrong, re-render the confirmation page with an error
            return res.render("confirm-delete", { user, error: "Incorrect password." });
        }

        // If password is correct, delete the user
        const deleteQuery = 'DELETE FROM user WHERE id = ?';
        connection.query(deleteQuery, [id], (delErr, delResult) => {
            if (delErr) {
                return res.status(500).send("Failed to delete user.");
            }
            res.redirect("/user");
        });
    });
});



// --------------- START SERVER ---------------
app.listen(port, () => {
    console.log(`Server is running on http://localhost:${port}`);
});