const express = require("express");
const path = require("path");
const bcrypt = require("bcrypt");
const db = require("./database/nittanyDatabase");

const app = express();
const PORT = 3000;

app.use(express.json());

app.use(express.static(path.join(__dirname, "public")));

app.get("/api/test", (req, res) => {
  const result = db.prepare("SELECT COUNT(*) AS count FROM Users").get();

  res.json({
    message: "Database successfully connected!",
    users: result.count,
  });
});

app.post("/api/login", async (req, res) => {
  const { email, userPassword, userRole } = req.body;

  if (!email || !userPassword || !userRole) {
    return res.status(400).json({
      message: "All fields are required. Please fill them in."
    });
  }

  try {
    const user = db.prepare("SELECT * FROM Users WHERE email = ?").get(email);

    if (!user) {
      return res.status(401).json({
        message: "Invalid login details."
      });
    }

    const passwordCheck = await bcrypt.compare(userPassword, user.userPassword);

    if (!passwordCheck || user.userRole !== userRole) {
      return res.status(401).json({
        message: "Invalid login details."
      });
    }

    return res.status(200).json({
      message: "Login successful.",
      user: {
        email: user.email,
        fullName: user.fullName,
        userRole: user.userRole
      }
    });
  } catch (error) {
    console.error("Login error: ", error);

    return res.status(500).json({
      message: "Internal server error."
    });
  }
});

app.post("/api/register", async (req, res) => {
  const { fullName, email, userPassword, phone, streetAddress, streetZip} = req.body;

  if (typeof fullName !== "string" ||
      typeof email !== "string" ||
      typeof userPassword !== "string" ||
      typeof phone !== "string" ||
      typeof streetAddress !== "string" ||
      typeof streetZip !== "string" ||
      !fullName.trim() ||
      !email.trim() ||
      !phone.trim() ||
      !streetAddress.trim()
    ) {
      return res.status(400).json({
        message: "Please fill in all fields."
      });
    }

    if (userPassword.length < 8 || !/^[0-9]{5}$/.test(streetZip)) {
      return res.status(400).json({
        message: "Password must have at least 8 characters and Zip code must have exactly 5 digits."
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    if (
      normalizedEmail.length > 100 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) ||
      fullName.trim().length > 100 ||
      phone.trim().length > 15 ||
      streetAddress.trim().length > 100
    ) {
      return res.status(400).json({
        message: "One or more fields contain invalid information."
      });
    }

    try {
      const existingUser = db.prepare(
        "SELECT email FROM Users WHERE email = ? COLLATE NOCASE"
      ).get(normalizedEmail);

      if (existingUser) {
      return res.status(409).json({
        message: "An account with this email already exists."
      });
    }

    const zip = db.prepare(
      "SELECT zipCode FROM Zipcode WHERE zipCode = ?"
    ).get(streetZip);

    if (!zip) {
      return res.status(400).json({
        message: "Zip code is not available in the database."
      });
    }

    const hashedPassword = await bcrypt.hash(userPassword, 10);

    const registerUser = db.transaction(() => {
      db.prepare(`INSERT INTO Users (email, userPassword, fullName, phone, userRole) VALUES (?, ?, ?, ?, ?)`)
        .run(
          normalizedEmail,
          hashedPassword,
          fullName.trim(),
          phone.trim(),
          "rider"
        );

      db.prepare(`INSERT OR IGNORE INTO Address (street, zipCode) VALUES (?, ?)`)
        .run(streetAddress.trim(), streetZip);

      db.prepare(`INSERT INTO Rider (email, userRole, streetAddress, streetZip) VALUES (?, ?, ?, ?)`)
        .run(
          normalizedEmail,
          "rider",
          streetAddress.trim(),
          streetZip
        );
    });

    registerUser();

    return res.status(201).json({
      message: "Account created successfully!"
    });
  } catch (error) {
    console.error("Registration error:", error);

    if (error.code === "SQLITE_CONSTRAINT_UNIQUE" || error.code === "SQLITE_CONSTRAINT_PRIMARYKEY") {
      return res.status(409).json({
        message: "An account with this email already exists."
      });
    }

    return res.status(500).json({
      message: "Unable to create account."
    });
  }
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
