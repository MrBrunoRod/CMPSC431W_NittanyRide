// Get the rider-page elements by their IDs
const rideCategory = document.getElementById("ride-category");
const availableRides = document.getElementById("available-rides");
const rideResults = document.getElementById("ride-results");
const requestButton = document.getElementById("request");
//Checkout/Offfering
const offeringDialog = document.getElementById("offering-dialog");
const closeOffering = document.getElementById("close-offering");
const checkoutDialog = document.getElementById("checkout-dialog");
const cancelCheckout = document.getElementById("cancel-checkout");
const rideRequestForm = document.getElementById("ride-request-form");

const offeringInfo = document.getElementById("offering-info");
const checkoutSummary = document.getElementById("checkout-summary");
const checkoutMessage = document.getElementById("checkout-message");
const paymentOption = document.getElementById("payment-option");
const newCardFields = document.getElementById("new-card-fields");

const cardNumberInput = document.getElementById("card-number");
const cardTypeInput = document.getElementById("card-type");
const expirationInput = document.getElementById("expiration-date");
//For Current
const currentRideDialog = document.getElementById("current-ride-dialog");
const currentRideInfo = document.getElementById("current-ride-info");
const currentRideLink = document.getElementById("current-ride-link");
const closeCurrentRide = document.getElementById("close-current-ride");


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

//container to add information
function addInfo(container, label, value) {
  const paragraph = document.createElement("p");

  const strong = document.createElement("strong");
  strong.textContent = `${label}: `;

  paragraph.append(strong, document.createTextNode(String(value)));

  container.appendChild(paragraph);
}
//Gettting the current ride we requested
async function loadCurrentRide() {
  currentRideInfo.textContent = "Loading your current ride...";
  //sending a request for the data however we are storing the data temporarily
  try {
    const response = await fetch("/api/current-ride", { cache: "no-store" });
    //parse it into json
    const data = await response.json();
    //error handling
    if (!response.ok) {
      throw new Error(data.message || "Could not load your current ride.");
    }

    currentRideInfo.replaceChildren();

    if (!data.ride) {
      currentRideInfo.textContent = "You do not have a current ride request.";
      return;
    }

    const ride = data.ride;
    const vehicle = [ride.vehicleYear, ride.make, ride.model]
      .filter(Boolean)
      .join(" ");
    //Inserting information into the Current Ride dialog
    addInfo(currentRideInfo, "Request", `#${ride.orderID}`);
    addInfo(currentRideInfo, "Status", ride.orderStatus);
    addInfo(currentRideInfo, "Ride type", ride.categoryName);
    addInfo(currentRideInfo, "Driver", ride.driverName);
    addInfo(currentRideInfo, "Vehicle", `${vehicle} · ${ride.color}`);
    addInfo(currentRideInfo, "Total", `$${Number(ride.totalAmount).toFixed(2)}`);
  } catch (error) {
    console.error("Current ride error:", error);
    currentRideInfo.textContent = error.message;
  }
}
//Listens for a click on the current ride request to show us the information
currentRideLink.addEventListener("click", (event) => {
  event.preventDefault();
  currentRideDialog.showModal();
  loadCurrentRide();
});
//closes the information when the close button is clicked
closeCurrentRide.addEventListener("click", () => {
  currentRideDialog.close();
});

//Full information of the ride
function displayOfferingDetails(offering) {
  // Remove previously displayed offering information.
  offeringInfo.replaceChildren();

  const vehicleName = [
    offering.vehicleYear,
    offering.make,
    offering.model
  ].filter(Boolean).join(" ");

  addInfo(offeringInfo, "Driver", offering.driverName);
  addInfo(offeringInfo, "Vehicle", vehicleName);
  addInfo(offeringInfo, "Color", offering.color);
  addInfo(offeringInfo, "License Plate", offering.plateNumber);
  addInfo(offeringInfo, "Available Seats", offering.availableSeats);
  addInfo(offeringInfo, "Vehicle Capacity", offering.seatCapacity);
  addInfo(
    offeringInfo,
    "Fare",
    `$${Number(offering.fareRate).toFixed(2)}`
  );

  offeringDialog.showModal();
}


function renderOfferings() {
  const sortBy = sortSelect.value;
  //sorts a copy  of the offering
  // sorts the color alphabetically
  const sortedOfferings = [...currentOfferings].sort((a, b) => {
    if (sortBy === "color") {
      return String(a.color ?? "").localeCompare(String(b.color ?? ""));
    }
    //compares the following feilds with each other
    const fields = {
      price: "fareRate",
      seats: "availableSeats",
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
    seats.textContent = `${offering.availableSeats ?? "N/A"} seats`;
    //changes the text to the fairRate if aviable 
    const fare = document.createElement("strong");
    fare.className = "vehicle-card__fare";
    fare.textContent = `$${Number(offering.fareRate).toFixed(2)}`;
    //Adds the information
    facts.append(color, seats);
    details.append(vehicleName, facts, fare);
    card.append(radio, details);

    card.addEventListener("click", () => {
      displayOfferingDetails(offering)
    });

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

// Load search results when the page first opens
rideCategory.dispatchEvent(new Event("change"));

//closes offering on click
closeOffering.addEventListener("click", () => {
  offeringDialog.close();
})

rideRequestForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const offering = getSelectedOffering();
  //error handling
  if (!offering) {
    alert("Please select an offering.");
    return;
  }

  checkoutMessage.textContent = "";

  displayCheckoutSummary(offering);

  try {
    await loadPaymentMethods();
    checkoutDialog.showModal();
  } catch (error) {
    console.error(error);
    alert("Unable to load payment methods.");
  }
});

cancelCheckout.addEventListener("click", () => {
  checkoutDialog.close();
});

function getSelectedOffering() {
  return currentOfferings.find(
    (offering) =>
      String(offering.offeringID) === String(selectedOfferingID)
  );
}

//Checkout summary display
function displayCheckoutSummary(offering) {
  checkoutSummary.replaceChildren();

  const vehicleName = [
    offering.vehicleYear,
    offering.make,
    offering.model
  ].filter(Boolean).join(" ");
  //inserting the info
  addInfo(checkoutSummary, "Driver", offering.driverName);
  addInfo(checkoutSummary, "Vehicle", vehicleName);
  addInfo(checkoutSummary, "Seats Requested", 1);
  addInfo(
    checkoutSummary,
    "Fare",
    `$${Number(offering.fareRate).toFixed(2)}`
  );
  addInfo(
    checkoutSummary,
    "Total",
    `$${Number(offering.fareRate).toFixed(2)}`
  );
}
//loads options that could be used to pay
async function loadPaymentMethods() {
  paymentOption.replaceChildren();

  const placeholder = new Option(
    "Choose a saved payment method",
    "",
    true,
    true
  );

  placeholder.disabled = true;
  paymentOption.add(placeholder);
  //
  const response = await fetch("/api/payment-methods");

  if (!response.ok) {
    throw new Error("Could not retrieve payment methods.");
  }

  const methods = await response.json();

  for (const method of methods) {
    const label = method.isDemo
      ? `Demo ${method.cardType}`
      : `${method.cardType} ending in ${method.last4}`;

    paymentOption.add(
      new Option(label, method.paymentID)
    );
  }
}

//toggles whether the new-card fields are required
paymentOption.addEventListener("change", () => {
  const enteringNewCard = paymentOption.value === "new";

  newCardFields.hidden = !enteringNewCard;

  cardNumberInput.required = enteringNewCard;
  cardTypeInput.required = enteringNewCard;
  expirationInput.required = enteringNewCard;

  if (!enteringNewCard) {
    cardNumberInput.value = "";
    cardTypeInput.value = "";
    expirationInput.value = "";
  }
});

const checkoutForm = document.getElementById("checkout-form");
const confirmRequest = document.getElementById("confirm-request");

//submits the ride request and handles the server response
checkoutForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const offering = getSelectedOffering();

  if (!offering) {
    checkoutMessage.textContent = "Please select a ride.";
    return;
  }

  confirmRequest.disabled = true;
  checkoutMessage.textContent = "Confirming your request...";
  //send the selected offering and payment to the server
  try {
    const response = await fetch("/api/ride-requests", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        offeringID: offering.offeringID,
        paymentID: Number(paymentOption.value)
      })
    });
    //pase json
    const data = await response.json();

    if (!response.ok) {
      checkoutMessage.textContent = data.message;
      return;
    }

    checkoutDialog.close();
    //alert confirming everything been done with the order ID
    alert(`Ride request confirmed! Order ID: ${data.orderID}`);

    selectedOfferingID = null;
    requestButton.disabled = true;

    rideRequestForm.reset();
    checkoutForm.reset();

    // Reload available rides.
    rideCategory.dispatchEvent(new Event("change"));

  } catch (error) {
    console.error("Checkout error:", error);

    checkoutMessage.textContent =
      "The request status is uncertain. Check your orders before retrying.";
  } finally {
    confirmRequest.disabled = false;
  }
});
