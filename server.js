const express = require("express");
const path = require("path");
const bcrypt = require("bcrypt");
const db = require("./database/nittanyDatabase");

const app = express();
const PORT = 3000;


app.use(express.json());
app.use("/api", require("./routes/profile"));
app.use("/api", require("./routes/driver"));

app.use(express.static(path.join(__dirname, "public")));

app.get("/api/test", (req, res) => {
  const result = db.prepare("SELECT COUNT(*) AS count FROM Users").get();

  res.json({
    message: "Database successfully connected!",
    users: result.count,
  });
});

///offering
//Handle requests for available offerings
app.get("/api/offerings", (req, res) => {
  const { categoryID } = req.query;
//Return an error if categoryID is missing
  if (!categoryID) {
    return res.status(400).json({ message: "categoryID is required." });
  }
  if (categoryID !== "all" && (!/^\d+$/.test(categoryID) || Number(categoryID) < 1)) {
    return res.status(400).json({ message: "categoryID must be a positive number or 'all'." });
  }
  //Build a query to retrieve offering and vehicle details 
  const sql = `
    SELECT o.offeringID, o.categoryID, c.categoryName, o.fareRate,
           v.plateNumber, v.make, v.model, v.vehicleYear, v.color, v.seatCapacity
    FROM Offering AS o
    JOIN Vehicle AS v ON o.vehiclePlate = v.plateNumber
    JOIN Category AS c ON o.categoryID = c.categoryID
    WHERE o.offerStatus = 'open'
  `;

  try {
    const results = categoryID === "all"
      ? db.prepare(`${sql} ORDER BY o.offeringID`).all()
      : db.prepare(`${sql} AND o.categoryID = ? ORDER BY o.offeringID`).all(Number(categoryID));
    res.json(results);
  } catch (error) {
    console.error("Error fetching offerings:", error);
    res.status(500).json({ message: "Could not fetch available offerings." });
  }
});
//////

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

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
