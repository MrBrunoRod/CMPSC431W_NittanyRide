const express = require("express");
const path = require("path");
const bcrypt = require("bcrypt");
const db = require("./database/nittanyDatabase");
const session = require("express-session");
const crypto = require("crypto");

const app = express();
const PORT = 3000;

app.use(express.json());

if (!process.env.SESSION_SECRET) {
  throw new Error("SESSION_SECRET environment variable is required.");
}

app.use(
  session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: "lax",
      secure: false,
      maxAge: 1000 * 60 * 60,
    },
  }),
);

app.use("/api", require("./routes/profile"));
app.use("/api", require("./routes/driver"));

app.use(express.static(path.join(__dirname, "public")));

function requireRider(req, res, next) {
  if (!req.session?.user) {
    return res.status(401).json({
      message: "Please sign in first."
    });
  }

  if (req.session.user.userRole !== "rider") {
    return res.status(403).json({
      message: "Only riders can request rides."
    });
  }

  next();
}

///offering
//Handle requests for available offerings
app.get("/api/offerings", (req, res) => {
  const { categoryID } = req.query;
  //Return an error if categoryID is missing
  if (!categoryID) {
    return res.status(400).json({ message: "categoryID is required." });
  }
  if (
    categoryID !== "all" &&
    (!/^\d+$/.test(categoryID) || Number(categoryID) < 1)
  ) {
    return res
      .status(400)
      .json({ message: "categoryID must be a positive number or 'all'." });
  }
  //Build a query to retrieve offering and vehicle details
  const sql = `
  SELECT
    o.offeringID,
    o.categoryID,
    c.categoryName,
    o.fareRate,
    o.availableSeats,
    v.plateNumber,
    v.make,
    v.model,
    v.vehicleYear,
    v.color,
    v.seatCapacity,
    u.fullName AS driverName
  FROM Offering AS o
  JOIN Vehicle AS v
    ON o.vehiclePlate = v.plateNumber
  JOIN Category AS c
    ON o.categoryID = c.categoryID
  JOIN Driver AS d
    ON v.driverEmail = d.email
  JOIN Users AS u
    ON d.email = u.email
  WHERE o.offerStatus = 'open'
    AND o.availableSeats > 0
`;

  try {
    const results =
      categoryID === "all"
        ? db.prepare(`${sql} ORDER BY o.offeringID`).all()
        : db
            .prepare(`${sql} AND o.categoryID = ? ORDER BY o.offeringID`)
            .all(Number(categoryID));
    res.json(results);
  } catch (error) {
    console.error("Error fetching offerings:", error);
    res.status(500).json({ message: "Could not fetch available offerings." });
  }
});
//////

//Current rides
app.get("/api/current-ride", requireRider, (req, res) => {
  try {
    //Build a query vehicle details
    const ride = db.prepare(`
      SELECT
        ro.orderID,
        ro.orderStatus,
        ro.totalAmount,
        o.fareRate,
        c.categoryName,
        v.make,
        v.model,
        v.vehicleYear,
        v.color,
        u.fullName AS driverName
      FROM RiderOrder AS ro
      JOIN Offering AS o ON ro.offeringID = o.offeringID
      JOIN Vehicle AS v ON o.vehiclePlate = v.plateNumber
      JOIN Category AS c ON o.categoryID = c.categoryID
      JOIN Driver AS d ON v.driverEmail = d.email
      JOIN Users AS u ON d.email = u.email
      WHERE ro.riderEmail = ?
        AND ro.orderStatus IN ('pending', 'accepted', 'in_progress')
      ORDER BY ro.orderID DESC
      LIMIT 1
    `).get(req.session.user.email);

    return res.json({ ride: ride ?? null });
  } catch (error) {
    console.error("Current ride lookup error:", error);
    return res.status(500).json({ message: "Could not load your current ride." });
  }
});
///


app.post("/api/login", async (req, res) => {
  const { email, userPassword, userRole } = req.body;

  if (!email || !userPassword || !userRole) {
    return res.status(400).json({
      message: "All fields are required. Please fill them in.",
    });
  }

  try {
    const user = db.prepare("SELECT * FROM Users WHERE email = ?").get(email);

    if (!user) {
      return res.status(401).json({
        message: "Invalid login details.",
      });
    }

    const passwordCheck = await bcrypt.compare(userPassword, user.userPassword);

    if (!passwordCheck || user.userRole !== userRole) {
      return res.status(401).json({
        message: "Invalid login details.",
      });
    }

    req.session.regenerate((error) => {
      if (error) {
        console.error("Session error:", error);

        return res.status(500).json({
          message: "Unable to create login session.",
        });
      }

      req.session.user = {
        email: user.email,
        userRole: userRole,
      };

      req.session.save((error) => {
        if (error) {
          console.error("Session save error:", error);

          return res.status(500).json({
            message: "Unable to save login session.",
          });
        }

        return res.status(200).json({
          message: "Login successful.",
          user: {
            email: user.email,
            fullName: user.fullName,
            userRole: user.userRole,
          },
        });
      });
    });
  } catch (error) {
    console.error("Login error: ", error);

    return res.status(500).json({
      message: "Internal server error.",
    });
  }
});

app.post("/api/logout", (req, res) => {
  if (!req.session) {
    return res.sendStatus(204);
  }

  req.session.destroy((error) => {
    if (error) {
      return res.status(500).json({
        message: "Unable to log out.",
      });
    }

    res.clearCookie("connect.sid");
    res.sendStatus(204);
  });
});

app.post("/api/register", async (req, res) => {
  const {
    userRole,
    fullName,
    email,
    userPassword,
    phone,
    streetAddress,
    streetZip,
    licenseNumber,
  } = req.body;

  // Only riders and drivers can register themselves.
  if (userRole !== "rider" && userRole !== "driver") {
    return res.status(400).json({
      message: "Invalid account type.",
    });
  }

  // Validate common user fields.
  if (
    typeof fullName !== "string" ||
    typeof email !== "string" ||
    typeof userPassword !== "string" ||
    typeof phone !== "string" ||
    !fullName.trim() ||
    !email.trim() ||
    !phone.trim()
  ) {
    return res.status(400).json({
      message: "Please fill in all required fields.",
    });
  }

  const normalizedEmail = email.trim().toLowerCase();

  if (
    normalizedEmail.length > 100 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) ||
    fullName.trim().length > 100 ||
    phone.trim().length > 15 ||
    userPassword.length < 8
  ) {
    return res.status(400).json({
      message: "Please provide valid account information.",
    });
  }

  // Validate rider-specific fields.
  if (userRole === "rider") {
    if (
      typeof streetAddress !== "string" ||
      typeof streetZip !== "string" ||
      !streetAddress.trim() ||
      streetAddress.trim().length > 100 ||
      !/^[0-9]{5}$/.test(streetZip)
    ) {
      return res.status(400).json({
        message: "Please provide a valid address and ZIP code.",
      });
    }
  }

  // Validate driver-specific fields.
  if (userRole === "driver") {
    if (
      typeof licenseNumber !== "string" ||
      !licenseNumber.trim() ||
      licenseNumber.trim().length > 100
    ) {
      return res.status(400).json({
        message: "Please enter a valid license number.",
      });
    }
  }

  try {
    // Check for an existing user.
    const existingUser = db
      .prepare(`SELECT email FROM Users WHERE email = ? COLLATE NOCASE`)
      .get(normalizedEmail);

    if (existingUser) {
      return res.status(409).json({
        message: "An account with this email already exists.",
      });
    }

    if (userRole === "rider") {
      // The address must reference an existing ZIP code.
      const zip = db
        .prepare(`SELECT zipCode FROM Zipcode WHERE zipCode = ?`)
        .get(streetZip);

      if (!zip) {
        return res.status(400).json({
          message: "ZIP code is not available in the database.",
        });
      }
    }

    if (userRole === "driver") {
      // License numbers must be unique.
      const existingDriver = db
        .prepare(`SELECT email FROM Driver WHERE licenseNumber = ?`)
        .get(licenseNumber.trim());

      if (existingDriver) {
        return res.status(409).json({
          message: "This license number is already registered.",
        });
      }
    }

    // Hash the password before storing it.
    const hashedPassword = await bcrypt.hash(userPassword, 10);

    const registerUser = db.transaction(() => {
      // Every account is inserted into Users.
      db.prepare(
        `INSERT INTO Users (email, userPassword, fullName, phone, userRole) VALUES (?, ?, ?, ?, ?)`,
      ).run(
        normalizedEmail,
        hashedPassword,
        fullName.trim(),
        phone.trim(),
        userRole,
      );

      if (userRole === "rider") {
        // Insert the address if necessary.
        db.prepare(
          `INSERT OR IGNORE INTO Address (street, zipCode) VALUES (?, ?)`,
        ).run(streetAddress.trim(), streetZip);

        // Create the rider profile.
        db.prepare(
          `INSERT INTO Rider (email, userRole, streetAddress, streetZip) VALUES (?, ?, ?, ?)`,
        ).run(normalizedEmail, "rider", streetAddress.trim(), streetZip);
      } else if (userRole === "driver") {
        // Create the driver profile with a zero balance.
        db.prepare(
          `INSERT INTO Driver (email, userRole, licenseNumber, balance) VALUES (?, ?, ?, ?)`,
        ).run(normalizedEmail, "driver", licenseNumber.trim(), 0);
      }
    });

    registerUser();

    return res.status(201).json({
      message: "Account created successfully!",
    });
  } catch (error) {
    console.error("Registration error:", error);

    if (
      error.code === "SQLITE_CONSTRAINT_UNIQUE" ||
      error.code === "SQLITE_CONSTRAINT_PRIMARYKEY"
    ) {
      return res.status(409).json({
        message: "An account with this email or license number already exists.",
      });
    }

    return res.status(500).json({
      message: "Unable to create account.",
    });
  }
});

app.get("/api/payment-methods", requireRider, (req, res) => {
  try {
    const riderEmail = req.session.user.email;

    const paymentMethods = db
      .prepare(
        `
      SELECT
        rowid AS paymentID,
        cardType,
        expirationDate,
        CASE
          WHEN cardNumber LIKE 'DEMO-%' THEN 1
          ELSE 0
        END AS isDemo,
        CASE
          WHEN cardNumber LIKE 'DEMO-%' THEN NULL
          ELSE SUBSTR(cardNumber, -4)
        END AS last4
      FROM Payment
      WHERE email = ?
      ORDER BY rowid
    `,
      )
      .all(riderEmail);

    return res.json(paymentMethods);
  } catch (error) {
    console.error("Payment methods error:", error);

    return res.status(500).json({
      message: "Unable to retrieve payment methods.",
    });
  }
});

app.post("/api/ride-requests", requireRider, (req, res) => {
  const { offeringID, paymentID } = req.body;
  const riderEmail = req.session.user.email;

  try {
    const createOrder = db.transaction(() => {
      // Find the offering and its driver.
      const offering = db
        .prepare(
          `
        SELECT o.fareRate, v.driverEmail
        FROM Offering o
        JOIN Vehicle v ON o.vehiclePlate = v.plateNumber
        WHERE o.offeringID = ?
          AND o.offerStatus = 'open'
          AND o.availableSeats > 0
      `,
        )
        .get(offeringID);

      if (!offering) {
        throw new Error("Offering is no longer available.");
      }

      // Verify the saved payment method belongs to this rider.
      const payment = db
        .prepare(
          `
        SELECT cardNumber
        FROM Payment
        WHERE rowid = ? AND email = ?
      `,
        )
        .get(paymentID, riderEmail);

      if (!payment) {
        throw new Error("Invalid payment method.");
      }

      // Deduct one seat and close the offering if full.
      db.prepare(
        `
        UPDATE Offering
        SET availableSeats = availableSeats - 1,
            offerStatus = CASE
              WHEN availableSeats = 1 THEN '2'
              ELSE 'open'
            END
        WHERE offeringID = ?
      `,
      ).run(offeringID);

      // Create the ride order.
      const order = db
        .prepare(
          `
        INSERT INTO RiderOrder
          (riderEmail, offeringID, cardNumber, totalAmount, orderStatus)
        VALUES (?, ?, ?, ?, 'completed')
      `,
        )
        .run(riderEmail, offeringID, payment.cardNumber, offering.fareRate);

      // Add the fare to the driver's balance.
      db.prepare(
        `
        UPDATE Driver
        SET balance = ROUND(balance + ?, 2)
        WHERE email = ?
      `,
      ).run(offering.fareRate, offering.driverEmail);

      return order.lastInsertRowid;
    });

    const orderID = createOrder();

    res.status(201).json({
      message: "Ride request confirmed!",
      orderID,
    });
  } catch (error) {
    console.error("Ride request error:", error.message);

    res.status(400).json({
      message: error.message,
    });
  }
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
