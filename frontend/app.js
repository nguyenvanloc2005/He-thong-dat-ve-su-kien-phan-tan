const state = {
  events: [],
  selectedEvent: null,
  trackedBookingId: null,
  authMode: "login",
  isAuthenticated: Boolean(localStorage.getItem("ticketly-account"))
};

const eventGrid = document.getElementById("event-grid");
const eventsLoading = document.getElementById("events-loading");
const bookingList = document.getElementById("booking-list");
const bookingsLoading = document.getElementById("bookings-loading");
const bookingDialog = document.getElementById("booking-dialog");

function updateAuthenticatedUi() {
  const ticketsButton = document.getElementById("my-tickets-button");
  const accountButton = document.querySelector(".register-button");
  const logoutButton = document.getElementById("logout-button");
  ticketsButton?.classList.toggle("hidden", !state.isAuthenticated);
  logoutButton?.classList.toggle("hidden", !state.isAuthenticated);
  if (accountButton) {
    accountButton.textContent = state.isAuthenticated ? "Tài khoản" : "Đăng nhập / Đăng ký";
  }
}

function setAuthenticated(account) {
  state.isAuthenticated = true;
  localStorage.setItem("ticketly-account", JSON.stringify(account));
  updateAuthenticatedUi();
}

updateAuthenticatedUi();

function escapeHtml(value) {
  const element = document.createElement("span");
  element.textContent = value ?? "";
  return element.innerHTML;
}

function formatDate(value) {
  return new Intl.DateTimeFormat("vi-VN", {
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  }).format(new Date(value));
}

function statusText(status) {
  const value = String(status).toLowerCase();
  if (value === "confirmed" || value === "1") return "Đã xác nhận";
  if (value === "rejected" || value === "2") return "Bị từ chối";
  return "Đang xử lý";
}

function statusClass(status) {
  const value = String(status).toLowerCase();
  if (value === "confirmed" || value === "1") return "confirmed";
  if (value === "rejected" || value === "2") return "rejected";
  return "pending";
}

function showToast(message, type = "success") {
  const toast = document.createElement("div");
  toast.className = `toast ${type}`;
  toast.textContent = message;
  document.getElementById("toast-region").appendChild(toast);
  window.setTimeout(() => toast.remove(), 4000);
}

async function apiFetch(url, options) {
  const response = await fetch(url, options);
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(data?.error || `Yêu cầu thất bại (${response.status})`);
  }
  return data;
}

async function loadEvents() {
  eventsLoading.classList.remove("hidden");
  eventGrid.innerHTML = "";
  try {
    state.events = await apiFetch("/events");
    renderEvents(state.events);
  } catch (error) {
    eventGrid.innerHTML = "";
    eventsLoading.classList.remove("hidden");
    eventsLoading.innerHTML = `<p>Không thể tải sự kiện: ${escapeHtml(error.message)}</p>`;
  } finally {
    eventsLoading.classList.add("hidden");
  }
}

function renderEvents(events) {
  if (!events.length) {
    eventGrid.innerHTML = '<div class="state-card"><p>Không tìm thấy sự kiện phù hợp.</p></div>';
    return;
  }

  eventGrid.innerHTML = events.map((event, index) => {
    const date = new Date(event.startsAt);
    const sold = event.capacity - event.availableTickets;
    const soldPercent = event.capacity ? Math.max(0, Math.min(100, sold / event.capacity * 100)) : 100;
    const soldOut = event.availableTickets <= 0;
    return `
      <article class="event-card">
        <div class="event-cover ${index % 2 ? "music" : ""}">
          <div class="event-date">
            <small>${date.toLocaleDateString("vi-VN", { month: "short" }).toUpperCase()}</small>
            <strong>${date.getDate()}</strong>
          </div>
        </div>
        <div class="event-content">
          <h3>${escapeHtml(event.name)}</h3>
          <p class="description">${escapeHtml(event.description)}</p>
          <div class="ticket-meta">
            <span>${formatDate(event.startsAt)}</span>
            <strong class="${soldOut ? "sold-out" : ""}">${soldOut ? "Hết vé" : `${event.availableTickets} vé còn lại`}</strong>
          </div>
          <div class="progress" title="${soldPercent.toFixed(0)}% đã bán">
            <span style="width:${soldPercent}%"></span>
          </div>
          <button class="primary-button" type="button" data-book="${event.id}" ${soldOut ? "disabled" : ""}>
            ${soldOut ? "Đã hết vé" : "Đặt vé ngay"}
          </button>
        </div>
      </article>`;
  }).join("");
}

function openBooking(eventId) {
  const event = state.events.find(item => item.id === eventId);
  if (!event) return;

  state.selectedEvent = event;
  document.getElementById("booking-event-id").value = event.id;
  document.getElementById("dialog-event-name").textContent = event.name;
  document.getElementById("dialog-event-info").textContent =
    `${formatDate(event.startsAt)} · Còn ${event.availableTickets} vé`;
  document.getElementById("booking-quantity").max = String(Math.min(10, event.availableTickets));
  document.getElementById("booking-error").classList.add("hidden");
  bookingDialog.showModal();
  document.getElementById("booking-user").focus();
}

document.getElementById("event-search").addEventListener("input", event => {
  const query = event.target.value.trim().toLowerCase();
  const filtered = state.events.filter(item =>
    item.name.toLowerCase().includes(query) ||
    item.description.toLowerCase().includes(query));
  renderEvents(filtered);
});

eventGrid.addEventListener("click", event => {
  const button = event.target.closest("[data-book]");
  if (button) openBooking(button.dataset.book);
});

document.querySelector(".dialog-close").addEventListener("click", () => bookingDialog.close());

document.getElementById("booking-form").addEventListener("submit", async event => {
  event.preventDefault();
  const submitButton = event.currentTarget.querySelector("button[type='submit']");
  const errorElement = document.getElementById("booking-error");
  submitButton.disabled = true;

  const payload = {
    eventId: document.getElementById("booking-event-id").value,
    userId: document.getElementById("booking-user").value.trim(),
    quantity: Number(document.getElementById("booking-quantity").value)
  };

  try {
    const booking = await apiFetch("/bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    bookingDialog.close();
    document.getElementById("lookup-user").value = payload.userId;
    state.trackedBookingId = booking.id;
    showToast(`Đã gửi yêu cầu đặt vé. Mã: ${booking.id}`);
    await loadEvents();
    switchView("bookings");
    await lookupBookings(payload.userId);
  } catch (error) {
    errorElement.textContent = error.message;
    errorElement.classList.remove("hidden");
  } finally {
    submitButton.disabled = false;
  }
});

async function lookupBookings(userId) {
  bookingsLoading.classList.remove("hidden");
  bookingList.innerHTML = "";
  try {
    const bookings = await apiFetch(`/users/${encodeURIComponent(userId)}/bookings`);
    renderBookings(bookings);
  } catch (error) {
    bookingList.innerHTML = `<div class="state-card"><p>${escapeHtml(error.message)}</p></div>`;
  } finally {
    bookingsLoading.classList.add("hidden");
  }
}

async function renderBookings(bookings) {
  if (!bookings.length) {
    bookingList.innerHTML = '<div class="state-card"><p>Người dùng này chưa có vé nào.</p></div>';
    return;
  }

  const eventLookup = new Map(state.events.map(event => [event.id, event]));
  const missingEvents = [...new Set(bookings.map(booking => booking.eventId))]
    .filter(id => !eventLookup.has(id));

  if (missingEvents.length) {
    await Promise.all(missingEvents.map(async id => {
      try {
        const event = await apiFetch(`/events/${id}`);
        eventLookup.set(id, event);
      } catch {
        eventLookup.set(id, null);
      }
    }));
  }

  bookingList.innerHTML = bookings.map(booking => {
    const event = eventLookup.get(booking.eventId);
    const status = statusClass(booking.status);
    return `
      <article class="booking-row" data-booking-id="${escapeHtml(booking.id)}">
        <div class="booking-id">${escapeHtml(booking.quantity)} vé</div>
        <div class="booking-main">
          <h3>${escapeHtml(event?.name || "Sự kiện")}</h3>
          <p>Mã: ${escapeHtml(booking.id)} · Tạo lúc ${formatDate(booking.createdAt)}</p>
          ${booking.rejectionReason ? `<p>Lý do: ${escapeHtml(booking.rejectionReason)}</p>` : ""}
        </div>
        <span class="status status-${status}">${statusText(booking.status)}</span>
      </article>`;
  }).join("");

  if (bookings.some(booking => statusClass(booking.status) === "pending")) {
    window.clearTimeout(renderBookings.pollTimer);
    renderBookings.pollTimer = window.setTimeout(() => {
      const userId = document.getElementById("lookup-user").value.trim();
      if (userId) lookupBookings(userId);
    }, 3000);
  }
}

document.getElementById("lookup-form").addEventListener("submit", event => {
  event.preventDefault();
  const userId = document.getElementById("lookup-user").value.trim();
  if (userId) lookupBookings(userId);
});

function switchView(viewName) {
  if (viewName === "bookings" && !state.isAuthenticated) {
    openAuth("login");
    return;
  }
  document.body.classList.remove("auth-page");
  document.querySelectorAll(".view").forEach(view => view.classList.remove("active"));
  document.querySelectorAll(".nav-link").forEach(link => link.classList.remove("active"));
  document.querySelectorAll(".category-scroll [data-view]").forEach(link => link.classList.remove("active"));
  document.querySelectorAll(".category-scroll [data-service]").forEach(link => link.classList.remove("active"));
  document.getElementById(`${viewName}-view`).classList.add("active");
  const matchingLink = document.querySelector(`[data-view="${viewName}"]`);
  if (matchingLink) matchingLink.classList.add("active");
  if (location.hash !== `#${viewName}`) history.pushState({}, "", `#${viewName}`);
  window.scrollTo({ top: 0, behavior: "smooth" });
}

const serviceConfigs = {
  "Khách sạn": {
    description: "Tìm nơi lưu trú phù hợp cho kỳ nghỉ hoặc chuyến công tác.",
    fields: [["Địa điểm", "text", "Thành phố, khu vực"], ["Ngày nhận phòng", "date", ""], ["Số khách", "number", "2"]]
  },
  "Vé máy bay": {
    description: "Khám phá chuyến bay và chọn hành trình phù hợp.",
    fields: [["Điểm đi", "text", "TP. Hồ Chí Minh"], ["Điểm đến", "text", "Hà Nội"], ["Ngày khởi hành", "date", ""]]
  },
  "Tàu hỏa": {
    description: "Tìm kiếm chỗ ngồi và đặt vé tàu hỏa dễ dàng.",
    fields: [["Ga đi", "text", "Ga Sài Gòn"], ["Ga đến", "text", "Ga Hà Nội"], ["Ngày đi", "date", ""]]
  },
  "Vé xe khách": {
    description: "Đặt vé xe khách đến nhiều tỉnh thành trên cả nước.",
    fields: [["Điểm đi", "text", "TP. Hồ Chí Minh"], ["Điểm đến", "text", "Đà Lạt"], ["Ngày khởi hành", "date", ""]]
  },
  "Đưa đón sân bay": {
    description: "Chọn dịch vụ đón hoặc đưa bạn đến sân bay an toàn.",
    fields: [["Điểm đón", "text", "Địa chỉ nhận khách"], ["Sân bay", "text", "Tên sân bay"], ["Thời gian", "datetime-local", ""]]
  },
  "Cho thuê xe": {
    description: "Lựa chọn phương tiện để chủ động cho chuyến đi.",
    fields: [["Địa điểm nhận xe", "text", "TP. Hồ Chí Minh"], ["Ngày nhận", "date", ""], ["Ngày trả", "date", ""]]
  },
  "Hoạt động & Giải trí": {
    description: "Khám phá điểm tham quan, tour và trải nghiệm thú vị.",
    fields: [["Địa điểm", "text", "Thành phố"], ["Ngày tham gia", "date", ""], ["Số người", "number", "2"]]
  },
  "Du thuyền": {
    description: "Tìm hành trình du thuyền và kỳ nghỉ trên biển.",
    fields: [["Điểm khởi hành", "text", "Cảng du thuyền"], ["Ngày khởi hành", "date", ""], ["Số khách", "number", "2"]]
  },
  "Trợ lý lập lịch": {
    description: "Xây dựng lịch trình du lịch phù hợp với nhu cầu của bạn.",
    fields: [["Điểm đến", "text", "Thành phố"], ["Ngày bắt đầu", "date", ""], ["Số ngày", "number", "3"]]
  },
  "Thêm": {
    description: "Khám phá thêm các dịch vụ du lịch và giải trí.",
    fields: [["Từ khóa", "text", "Tên dịch vụ"], ["Địa điểm", "text", "Thành phố"], ["Ngày", "date", ""]]
  }
};

function switchService(serviceName) {
  document.body.classList.remove("auth-page");
  document.querySelectorAll(".view").forEach(view => view.classList.remove("active"));
  document.querySelectorAll(".nav-link").forEach(link => link.classList.remove("active"));
  document.querySelectorAll(".category-scroll [data-view], .category-scroll [data-service]").forEach(link => {
    link.classList.remove("active");
  });

  document.getElementById("service-view").classList.add("active");
  document.getElementById("service-heading").textContent = serviceName;
  const config = serviceConfigs[serviceName] || serviceConfigs["Thêm"];
  document.getElementById("service-description").textContent =
    config.description;

  document.querySelector(`[data-service="${CSS.escape(serviceName)}"]`)?.classList.add("active");
  const fields = config.fields.map(([label, type, placeholder], index) => `
    <label>${escapeHtml(label)}
      <input type="${type}" ${type === "number" ? 'min="1"' : ""} value="${escapeHtml(placeholder && type === "number" ? placeholder : "")}" placeholder="${escapeHtml(type === "text" ? placeholder : "")}" ${index === 0 ? "required" : ""}>
    </label>`).join("");
  document.getElementById("service-options").innerHTML = `
    <form class="service-search" id="service-search-form">
      ${fields}
      <button type="submit">Tìm kiếm</button>
    </form>
    <article class="service-option">
      <h3>Tìm kiếm ${escapeHtml(serviceName)}</h3>
      <p>Chọn địa điểm, thời gian và nhu cầu để xem các lựa chọn phù hợp nhất.</p>
    </article>
    <article class="service-option">
      <h3>Ưu đãi hấp dẫn</h3>
      <p>Tổng hợp các chương trình khuyến mãi dành riêng cho dịch vụ này.</p>
    </article>
    <article class="service-option">
      <h3>Hỗ trợ nhanh</h3>
      <p>Nhận tư vấn và hướng dẫn đặt dịch vụ trong thời gian ngắn nhất.</p>
    </article>`;

  document.getElementById("service-search-form").addEventListener("submit", event => {
    event.preventDefault();
    showToast(`Đang tìm dịch vụ ${serviceName}`);
  });

  const serviceSlug = Object.entries(serviceSlugs).find(([, name]) => name === serviceName)?.[0];
  if (serviceSlug) history.pushState({}, "", `#${serviceSlug}`);
  window.scrollTo({ top: 0, behavior: "smooth" });
}

const serviceSlugs = {
  "khach-san": "Khách sạn",
  "ve-may-bay": "Vé máy bay",
  "tau-hoa": "Tàu hỏa",
  "ve-xe-khach": "Vé xe khách",
  "dua-don-san-bay": "Đưa đón sân bay",
  "cho-thue-xe": "Cho thuê xe",
  "hoat-dong-giai-tri": "Hoạt động & Giải trí",
  "du-thuyen": "Du thuyền",
  "tro-ly-lap-lich": "Trợ lý lập lịch",
  "them": "Thêm"
};

function openAuth(authName) {
  document.body.classList.add("auth-page");
  document.querySelectorAll(".view").forEach(view => view.classList.remove("active"));
  document.querySelectorAll(".category-scroll [data-view], .category-scroll [data-service]").forEach(link => {
    link.classList.remove("active");
  });
  document.getElementById("auth-view").classList.add("active");
  state.authMode = authName === "register" ? "register" : "login";
  const isRegister = state.authMode === "register";
  document.getElementById("login-form").classList.toggle("hidden", isRegister);
  document.getElementById("register-form").classList.toggle("hidden", !isRegister);
  if (location.hash !== "#account") history.pushState({}, "", "#account");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function routeFromHash() {
  const hash = location.hash.replace("#", "");
  if (hash === "login" || hash === "register") {
    openAuth(hash);
  } else if (hash === "account") {
    openAuth(state.authMode);
  } else if (serviceSlugs[hash]) {
    switchService(serviceSlugs[hash]);
  } else if (hash === "bookings") {
    switchView("bookings");
  } else if (!hash || hash === "events") {
    switchView("events");
  }
}

document.querySelectorAll(".nav-link").forEach(link => {
  link.addEventListener("click", () => switchView(link.dataset.view));
});

const posterTrack = document.getElementById("poster-track");
document.querySelectorAll("[data-poster-direction]").forEach(button => {
  button.addEventListener("click", () => {
    posterTrack.scrollBy({
      left: posterTrack.clientWidth * Number(button.dataset.posterDirection),
      behavior: "smooth"
    });
  });
});

document.querySelectorAll(".category-scroll [data-view]").forEach(link => {
  link.addEventListener("click", () => switchView(link.dataset.view));
});

document.querySelectorAll(".category-scroll [data-service]").forEach(link => {
  link.addEventListener("click", () => switchService(link.dataset.service));
});

document.querySelectorAll("[data-auth]").forEach(button => {
  button.addEventListener("click", () => {
    if (button.classList.contains("register-button") && state.isAuthenticated) {
      switchView("bookings");
      return;
    }
    openAuth(button.dataset.auth);
  });
});

document.querySelectorAll("[data-auth-provider]").forEach(button => {
  button.addEventListener("click", () => {
    const provider = button.dataset.authProvider;
    const action = button.dataset.authAction;

    if (provider === "google") {
      setAuthenticated({ name: "Người dùng Google", provider: "google" });
      showToast(action === "register" ? "Đăng ký bằng Google thành công" : "Đăng nhập bằng Google thành công");
      switchView("events");
      return;
    }

    if (action === "register") {
      document.getElementById("register-email").required = false;
      document.getElementById("register-password").required = false;
      document.getElementById("register-phone").focus();
      document.getElementById("register-phone").scrollIntoView({ behavior: "smooth", block: "center" });
      showToast("Nhập số điện thoại để đăng ký");
      return;
    }

    const phoneInput = document.getElementById("login-email");
    document.getElementById("login-password").required = false;
    phoneInput.value = "";
    phoneInput.placeholder = "Nhập số điện thoại, ví dụ: 0901234567";
    phoneInput.focus();
    phoneInput.scrollIntoView({ behavior: "smooth", block: "center" });
    showToast("Nhập số điện thoại để nhận mã đăng nhập");
  });
});

document.querySelectorAll("[data-auth-back]").forEach(button => {
  button.addEventListener("click", () => switchView("events"));
});

const logoutDialog = document.getElementById("logout-dialog");

document.getElementById("logout-button").addEventListener("click", () => {
  logoutDialog.showModal();
});

document.querySelector(".logout-dialog-close").addEventListener("click", () => {
  logoutDialog.close();
});

document.getElementById("cancel-logout").addEventListener("click", () => {
  logoutDialog.close();
});

document.getElementById("confirm-logout").addEventListener("click", () => {
  localStorage.removeItem("ticketly-account");
  state.isAuthenticated = false;
  updateAuthenticatedUi();
  logoutDialog.close();
  showToast("Đã đăng xuất");
  switchView("events");
});

document.querySelectorAll("[data-toggle-password]").forEach(button => {
  button.addEventListener("click", () => {
    const input = document.getElementById(button.dataset.togglePassword);
    const show = input.type === "password";
    input.type = show ? "text" : "password";
    button.textContent = show ? "Ẩn" : "Hiện";
  });
});

document.getElementById("login-form").addEventListener("submit", event => {
  event.preventDefault();
  const error = document.getElementById("login-error");
  const account = document.getElementById("login-email").value.trim();
  const password = document.getElementById("login-password").value;
  const phoneLogin = /^[0-9]{10,11}$/.test(account);
  if (phoneLogin) {
    setAuthenticated({ name: account, phone: account, provider: "phone" });
    error.classList.add("hidden");
    showToast("Đăng nhập bằng số điện thoại thành công");
    switchView("events");
    return;
  }
  if (!account || password.length < 6) {
    error.textContent = "Vui lòng nhập đầy đủ thông tin và mật khẩu tối thiểu 6 ký tự.";
    error.classList.remove("hidden");
    return;
  }
  error.classList.add("hidden");
  setAuthenticated({ name: account, email: account, provider: "email" });
  showToast("Đăng nhập thành công");
  switchView("events");
});

document.getElementById("register-form").addEventListener("submit", event => {
  event.preventDefault();
  const error = document.getElementById("register-error");
  const email = document.getElementById("register-email").value.trim();
  const password = document.getElementById("register-password").value;
  const confirmPassword = document.getElementById("register-confirm-password").value;
  if (!email || password.length < 6 || password !== confirmPassword) {
    error.textContent = "Vui lòng nhập email hợp lệ và xác nhận mật khẩu trùng khớp.";
    error.classList.remove("hidden");
    return;
  }
  error.classList.add("hidden");
  localStorage.setItem("ticketly-account", JSON.stringify({ name: email, email, provider: "email" }));
  setAuthenticated({ name: email, email, provider: "email" });
  showToast("Tạo tài khoản thành công");
  openAuth("login");
});

window.addEventListener("popstate", routeFromHash);
window.addEventListener("hashchange", routeFromHash);

routeFromHash();
loadEvents();
