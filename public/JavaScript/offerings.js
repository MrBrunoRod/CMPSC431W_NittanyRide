(function () {
  const email = sessionStorage.getItem("userEmail");
  const form = document.getElementById("offeringForm");
  const message = document.getElementById("offMessage");
  const $ = (id) => document.getElementById(id);
  const STATUS_LABEL = { open: "Active", booked: "Booked" };
  let editingId = null; // null = publishing a new offering

  function say(text, isError) {
    message.textContent = text;
    message.className = isError ? "error" : "success";
  }

  if (!email) {
    say("Log in again to manage your offerings.", true);
    form.querySelectorAll("input, select, textarea, button").forEach((e) => { e.disabled = true; });
    return;
  }

  async function api(method, url, body) {
    const response = await fetch(url, {
      method,
      cache: "no-store",
      headers: { "Content-Type": "application/json" },
      body: body && JSON.stringify(body),
    });
    return { ok: response.ok, data: await response.json() };
  }

  // Make an element with text (text, not HTML, so nothing a user types can run as code).
  function el(tag, text, parent) {
    const element = document.createElement(tag);
    element.textContent = text;
    parent.appendChild(element);
    return element;
  }

  function fillSelect(select, items) {
    if (select.options.length > 0) return; // only needed once
    items.forEach(([value, label]) => {
      el("option", label, select).value = value;
    });
  }

  async function load() {
    const { ok, data } = await api("GET", "/api/driver/offerings?email=" + encodeURIComponent(email));
    if (!ok) return say(data.message, true);

    fillSelect($("offVehicle"), data.vehicles.map((v) =>
      [v.plateNumber, `${v.vehicleYear} ${v.make} ${v.model} (${v.plateNumber}, ${v.seatCapacity} seats)`]));
    fillSelect($("offCategory"), data.categories.map((c) => [c.categoryID, c.label]));

    const list = $("offeringList");
    list.textContent = "";
    // Removed offerings stay in the database but are not shown here.
    const shown = data.offerings.filter((o) => o.offerStatus !== "inactive");
    if (shown.length === 0) el("p", "You have not published any offerings yet.", list);

    shown.forEach((o) => {
      const card = el("div", "", list);
      card.className = "card";

      const title = el("h4", `${o.vehicleYear} ${o.make} ${o.model} (${o.color})`, card);
      el("span", STATUS_LABEL[o.offerStatus], title).className = "badge " + o.offerStatus;
      el("p", `Category: ${o.categoryName}  |  $${Number(o.fareRate).toFixed(2)} per seat`, card);
      if (o.pickupZone) el("p", `Pickup zone: ${o.pickupZone}`, card);
      if (o.description) el("p", o.description, card);

      const actions = el("div", "", card);
      actions.className = "actions";

      el("button", "Edit", actions).addEventListener("click", () => startEdit(o));
      const remove = el("button", "Remove", actions);
      remove.className = "danger";
      remove.addEventListener("click", async () => {
        if (!confirm("Remove this offering from the marketplace?")) return;
        const result = await api("DELETE", `/api/driver/offerings/${o.offeringID}?email=${encodeURIComponent(email)}`);
        if (editingId === o.offeringID) resetForm();
        say(result.data.message, !result.ok);
        load();
      });
    });
  }

  function startEdit(o) {
    editingId = o.offeringID;
    $("formTitle").textContent = "Edit offering";
    $("offSubmit").textContent = "Save changes";
    $("offCancel").hidden = false;
    $("offVehicle").value = o.vehiclePlate;
    $("offVehicle").disabled = true; // an offering's vehicle cannot change
    $("offCategory").value = o.categoryID;
    $("offFare").value = o.fareRate;
    $("offZone").value = o.pickupZone || "";
    $("offDescription").value = o.description || "";
    say("", false);
    form.scrollIntoView({ behavior: "smooth" });
  }

  function resetForm() {
    editingId = null;
    form.reset();
    $("offVehicle").disabled = false;
    $("formTitle").textContent = "Publish a new offering";
    $("offSubmit").textContent = "Publish offering";
    $("offCancel").hidden = true;
  }

  $("offCancel").addEventListener("click", () => { resetForm(); say("", false); });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const body = {
      email,
      plateNumber: $("offVehicle").value,
      categoryID: $("offCategory").value,
      fareRate: $("offFare").value,
      pickupZone: $("offZone").value,
      description: $("offDescription").value,
    };

    try {
      const result = editingId === null
        ? await api("POST", "/api/driver/offerings", body)
        : await api("PUT", `/api/driver/offerings/${editingId}`, body);

      if (result.ok) {
        resetForm();
        load();
      }
      say(result.data.message, !result.ok);
    } catch (error) {
      console.error(error);
      say("Unable to connect to server. Please try again.", true);
    }
  });

  load().catch((error) => {
    console.error(error);
    say("Unable to connect to server. Please try again.", true);
  });
})();