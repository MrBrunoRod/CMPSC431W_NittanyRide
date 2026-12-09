# CMPSC431W_NittanyRide
Repo for the NittanyRide project

# NittanyRide

## Project Description
NittanyRide is a ride-sharing application developed using HTML/CSS, JavaScript, Express.js, and SQLite.

## Prerequisites
Before running the project, make sure the following is installed:

- [Node.js] (Node.js 24 LTS recommended)
- npm (included in Node.js)

## Installation

1. Clone the repository:

   ```bash
   git clone git@github.com:MrBrunoRod/CMPSC431W_NittanyRide.git
   ```

2. Navigate to the project directory:

   ```bash
   cd CMPSC431W_NittanyRide
   ```

3. Install the project dependencies:

   ```bash
   npm install
   ```

   check package.json to verify that bcrypt, better-sqlite3, csv-parser, express, and express-session are installed

## Database Setup

1. Create the SQLite database and tables:

   If database.sqlite already exists in the database directory, delete it and then run:

   ```bash
   node database/createTables.js
   ```

2. Import the provided CSV data into the database:

   ```bash
   node database/populateDatabase.js
   ```

   Make sure the CSV files are in the expected data directory before running this command.

3. Migrate offering and ride order columns to database:

   ```bash
   node database/migrate.js
   ```

## Running the Application

If on Linux/Mac run:

```bash
export SESSION_SECRET="$(openssl rand -hex 32)"
```

If on Windows run:

```bash
$env:SESSION_SECRET = node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Start the application from root directory:

```bash
node server.js
```

Open the application in your browser at:

```text
http://localhost:3000/HTML/index.html
```

For full and proper testing as the project stands, it is recommended that you login as one of the users in the
Users.csv file. Below are some of the ones you can pick from:

For a rider set account type to rider and use:

Email: alice.miller@example.com
Password: Pass123!Alice

For a driver set account type to driver and use:

Email: elena.rodriguez@example.com
Password: Drive123!Elena

For support staff set account type to driver and use:

Email: bruno.rodriguez@example.com
Password: Support123!Bruno

## Project Structure

```text
CMPSC431W_NittanyRide/
├── database/
│   ├── nittanyDatabase.js
│   ├── createTables.js
│   ├── populateData.js
│   |── migrate.js
|   └── database.sqlite
├── public/
│   ├── css/
│   ├── javascript/
│   |── html/
|   └── image/
├── data/
│   └── CSV files
├── routes/
│   ├── driver.js
│   └── profile.js
├── server.js
├── package.json
└── README.md
```

## Notes

- Run the database setup, data population, and migration commands before starting the application.
- The application runs locally on port 3000 so if it's inside WSL you should open a browser from there or open it from the editor.
- Avoid manually editting the generated SQLite database.
