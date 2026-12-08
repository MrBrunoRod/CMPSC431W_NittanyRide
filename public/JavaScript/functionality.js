// Get the rider-page elements by their IDs
const rideCategory = document.getElementById("ride-category");
const availableRides = document.getElementById("available-rides");
const rideResults = document.getElementById("ride-results");
const requestButton = document.getElementById("request");

let selectedOfferingID = null;
let currentOfferings = [];

//creates a container to hold the label and dropdown
const sortContainer = document.createElement("div");
sortContainer.className = "ride-sort";
sortContainer.hidden = true;
//links the label to the dropdown with the matching id
const sortLabel = document.createElement("label");
sortLabel.htmlFor = "ride-sort";
sortLabel.textContent = "Sort vehicles by";
//creates the dropdown itself
const sortSelect = document.createElement("select");
sortSelect.id = "ride-sort";

// Define the sort options shown in the dropdown.
[
  ["price", "Price: Low to high"],
  ["seats", "Seats: Low to high"],
  ["color", "Color: A to Z"],
  ["year", "Year: Oldest to newest"],
].forEach(([value, text]) => {
  const option = document.createElement("option");
  option.value = value;
  option.textContent = text;
  sortSelect.append(option);
});

sortContainer.append(sortLabel, sortSelect);
rideResults.before(sortContainer);

function renderOfferings() {
  const sortBy = sortSelect.value;
  //sorts the color alphabetically
  const sortedOfferings = [...currentOfferings].sort((a, b) => {
    if (sortBy === "color") {
      return String(a.color ?? "").localeCompare(String(b.color ?? ""));
    }
    //compares the following feilds with each other
    const fields = {
      price: "fareRate",
      seats: "seatCapacity",
      year: "vehicleYear",
    };
    const field = fields[sortBy];
    return Number(a[field] ?? 0) - Number(b[field] ?? 0);
  });

  rideResults.replaceChildren();

  sortedOfferings.forEach((offering) => {
    const card = document.createElement("label");
    card.className = "vehicle-card";
    //creates a radio button for all the offers and enables the requestButton
    const radio = document.createElement("input");
    radio.type = "radio";
    radio.name = "selectedOffering";
    radio.value = offering.offeringID;
    radio.checked = String(offering.offeringID) === String(selectedOfferingID);
    radio.addEventListener("change", () => {
      selectedOfferingID = offering.offeringID;
      requestButton.disabled = false;
    });

    const details = document.createElement("div");
    details.className = "vehicle-card__details";

    const vehicleName = document.createElement("strong");
    vehicleName.className = "vehicle-card__name";
    vehicleName.textContent = [offering.vehicleYear, offering.make, offering.model]
      .filter(Boolean)
      .join(" ");

    const facts = document.createElement("div");
    facts.className = "vehicle-card__facts";
    //changes the text to the color if aviable 
    const color = document.createElement("span");
    color.textContent = offering.color ?? "Color not listed";
    //changes the text to the seatings if aviable 
    const seats = document.createElement("span");
    seats.textContent = `${offering.seatCapacity ?? "N/A"} seats`;
    //changes the text to the fairRate if aviable 
    const fare = document.createElement("strong");
    fare.className = "vehicle-card__fare";
    fare.textContent = `$${Number(offering.fareRate).toFixed(2)}`;
    //Adds the information
    facts.append(color, seats);
    details.append(vehicleName, facts, fare);
    card.append(radio, details);
    rideResults.append(card);
  });
}

// Redraw the vehicle cards when the rider changes the sort order.
sortSelect.addEventListener("change", renderOfferings);

// Fetch matching offerings when the rider changes the ride category.
rideCategory.addEventListener("change", async () => {
  const categoryID = rideCategory.value;

  rideResults.replaceChildren();
  sortContainer.hidden = true;
  availableRides.hidden = false;
  requestButton.disabled = true;
  selectedOfferingID = null;
  currentOfferings = [];

  //Checks for a selected value
  if (!categoryID) {
    rideResults.textContent = "Select a ride type to see available vehicles.";
    return;
  }
  rideResults.textContent = "Loading available vehicles...";

  //sends the server a request to access the data
  try {
    const response = await fetch(
      `/api/offerings?categoryID=${encodeURIComponent(categoryID)}`
    );
    if (!response.ok) {
      throw new Error(`Request failed with status ${response.status}`);
    }

    //Parse the response as JSON
    const data = await response.json();
    currentOfferings = Array.isArray(data)
      ? data
      : data.offerings ?? data.vehicles ?? [];
    //checks that there is data in the offerings
    if (currentOfferings.length === 0) {
      rideResults.textContent = "No available vehicles for this ride type.";
      return;
    }
    sortContainer.hidden = false;
    renderOfferings();
  } catch (error) {
    console.error("Error fetching available vehicles:", error);
    rideResults.textContent = "Could not load vehicles. Please try again.";
  }
});


