const express = require("express");
const db = require("../database/nittanyDatabase");

const router = express.Router();
const text = (value) => (typeof value === "string" ? value.trim() : "");

const isDriver = (email) =>
  db.prepare("SELECT 1 FROM Users WHERE email = ? AND userRole = 'driver'").get(email);

const ownOffering = (id, email) =>
  db.prepare(`
    SELECT f.offeringID, f.offerStatus
    FROM Offering f JOIN Vehicle v ON v.plateNumber = f.vehiclePlate
    WHERE f.offeringID = ? AND v.driverEmail = ?`).get(id, email);

function readFields(body) {
  const categoryID = Number(body.categoryID);
  const fareRate = Number(body.fareRate);
  const description = text(body.description);

  if (!db.prepare("SELECT 1 FROM Category WHERE categoryID = ? AND parentID IS NOT NULL").get(categoryID)) {
    return { error: "Choose a ride-type category." };
  }
  if (!(fareRate > 0)) return { error: "Fare rate must be greater than 0." };

  return { values: [categoryID, fareRate, description, text(body.pickupZone) || null] };
}

router.get("/driver/offerings", (req, res) => {
  const email = text(req.query.email);
  if (!isDriver(email)) return res.status(403).json({ message: "Drivers only." });

  const vehicles = db.prepare(
    "SELECT plateNumber, make, model, vehicleYear, seatCapacity FROM Vehicle WHERE driverEmail = ?"
  ).all(email);

  const categories = db.prepare(`
    SELECT c.categoryID, p.categoryName || ' > ' || c.categoryName AS label
    FROM Category c JOIN Category p ON p.categoryID = c.parentID
    ORDER BY label`).all();

  const offerings = db.prepare(`
    SELECT f.offeringID, f.vehiclePlate, f.categoryID, f.fareRate, f.pickupZone,
           f.description, f.offerStatus, v.make, v.model, v.vehicleYear, v.color, v.seatCapacity,
           c.categoryName
    FROM Offering f
    JOIN Vehicle v  ON v.plateNumber = f.vehiclePlate
    JOIN Category c ON c.categoryID = f.categoryID
    WHERE v.driverEmail = ?
    ORDER BY CASE f.offerStatus WHEN 'open' THEN 0 WHEN 'booked' THEN 1 ELSE 2 END, f.offeringID DESC`
  ).all(email);

  return res.json({ vehicles, categories, offerings });
});

router.post("/driver/offerings", (req, res) => {
  const body = req.body || {};
  const email = text(body.email);
  const plate = text(body.plateNumber);
  if (!isDriver(email)) return res.status(403).json({ message: "Drivers only." });

  const vehicle = db.prepare("SELECT seatCapacity FROM Vehicle WHERE plateNumber = ? AND driverEmail = ?")
    .get(plate, email);
  if (!vehicle) return res.status(400).json({ message: "Choose one of your own vehicles." });

  const { error, values } = readFields(body);
  if (error) return res.status(400).json({ message: error });

  if (db.prepare("SELECT 1 FROM Offering WHERE vehiclePlate = ? AND offerStatus <> 'inactive'").get(plate)) {
    return res.status(409).json({ message: "This vehicle already has an offering. Edit or remove it first." });
  }

  db.prepare(`
    INSERT INTO Offering (vehiclePlate, categoryID, fareRate, description, pickupZone, openSeats)
    VALUES (?, ?, ?, ?, ?, ?)`).run(plate, ...values, vehicle.seatCapacity);
  return res.status(201).json({ message: "Offering published." });
});

router.put("/driver/offerings/:id", (req, res) => {
  const body = req.body || {};
  const email = text(body.email);
  if (!isDriver(email)) return res.status(403).json({ message: "Drivers only." });

  const offering = ownOffering(req.params.id, email);
  if (!offering) return res.status(404).json({ message: "Offering not found." });
  if (offering.offerStatus === "inactive") {
    return res.status(400).json({ message: "A removed offering cannot be edited." });
  }

  const { error, values } = readFields(body);
  if (error) return res.status(400).json({ message: error });

  db.prepare(`
    UPDATE Offering
    SET categoryID = ?, fareRate = ?, description = ?, pickupZone = ?
    WHERE offeringID = ?`).run(...values, offering.offeringID);
  return res.json({ message: "Offering updated." });
});

router.delete("/driver/offerings/:id", (req, res) => {
  const email = text(req.query.email);
  if (!isDriver(email)) return res.status(403).json({ message: "Drivers only." });

  const offering = ownOffering(req.params.id, email);
  if (!offering) return res.status(404).json({ message: "Offering not found." });
  if (offering.offerStatus === "inactive") {
    return res.status(400).json({ message: "This offering is already removed." });
  }

  db.prepare("UPDATE Offering SET offerStatus = 'inactive' WHERE offeringID = ?").run(offering.offeringID);
  return res.json({ message: "Offering removed from the marketplace." });
});

router.use((error, req, res, next) => {
  console.error("Offering error: ", error);
  res.status(500).json({ message: "Internal server error." });
});

module.exports = router;