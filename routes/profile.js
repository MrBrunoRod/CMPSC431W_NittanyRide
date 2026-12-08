const express = require("express");
const bcrypt = require("bcrypt");
const db = require("../database/nittanyDatabase");

const router = express.Router();

const text = (value) => (typeof value === "string" ? value.trim() : "");

router.get("/profile", (req, res) => {
    const user = db
        .prepare("SELECT email, fullName, phone, userRole FROM Users WHERE email = ?")
        .get(text(req.query.email));

    if(!user) {
        return res.status(404).json({ message: "User not found" });
    }
    return res.json({ user });
});

router.put("/profile", async (req, res) => {
    const body = req.body || {};
    const email = text(body.email);
    const fullName = text(body.fullName);
    const phone = text(body.phone);
    const currentPassword = typeof body.currentPassword === "string" ? body.currentPassword : "";
    const newPassword = typeof body.newPassword === "string" ? body.newPassword: "";

    try {
        const user = db.prepare("SELECT userPassword FROM Users WHERE email = ?").get(email);
        if (!user){
            return res.status(404).json({ message: "User not found. "});
        }
        if (!fullName || !phone) {
            return res.status(400).json({ message: "Name and phone cannot be empty." });
        }

        let passwordHash = user.userPassword;

        if (newPassword) {
                if (newPassword.length < 8) {
                    return res.status(400).json({ message: "New password must be at least 8 characters." });
                }
                if (!(await bcrypt.compare(currentPassword, user.userPassword))) {
                    return res.status(403).json({ message: "Current password is incorrect." });
                }
                if (newPassword === currentPassword) {
                    return res.status(400).json({ message: "New password must be different from the current password." });
                }
                passwordHash = await bcrypt.hash(newPassword, 10);
            }

            db.prepare("UPDATE Users SET fullName = ?, phone = ?, userPassword = ? WHERE email = ?")
                .run(fullName, phone, passwordHash, email);
            
            return res.json({ message: "Profile updated.", user: {email, fullName, phone } });
        } catch (error) {
            console.error("Profile error: ", error);
            return res.status(500).json({ message: "Internal server error." });
        }
});

module.exports = router;