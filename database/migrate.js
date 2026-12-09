const db = require("./nittanyDatabase");

function hasColumn(table, column) {
    return db.prepare(`PRAGMA table_info(${table})`).all().some((c) => c.name === column);
}

function addColumn(table, column, definition) {
    if (!hasColumn(table, column)) {
        db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
        console.log(`Added ${table}.${column}`);
    }
} 

try {
    addColumn("Offering", "openSeats", "INTEGER NOT NULL DEFAULT 0");
    addColumn("Offering", "pickupZone", "VARCHAR(50)");
    addColumn("Offering", "description", "VARCHAR(300)");
    addColumn("RiderOrder", "seats", "INTEGER NOT NULL DEFAULT 1");
    addColumn("RiderOrder", "orderTime", "TEXT");

    db.exec(`
        UPDATE Offering
        SET openSeats = (SELECT seatCapacity FROM Vehicle WHERE plateNumber = Offering.vehiclePlate)
        WHERE openSeats = 0 AND offerStatus = 'open'
        `);

    console.log("Migration complete");
} catch (error) {
    console.error("Migration failed: ", error);
}