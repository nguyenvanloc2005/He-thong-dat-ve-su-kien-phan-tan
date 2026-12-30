const state = {
  events: [],
  selectedEvent: null,
  trackedBookingId: null,
};

const eventGrid = document.getElementById("event-grid");
const eventsLoading = document.getElementById("events-loading");
const bookingList = document.getElementById("booking-list");
const bookingsLoading = document.getElementById("bookings-loading");
const bookingDialog = document.getElementById("booking-dialog");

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
    minute: "2-digit",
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
    eventGrid.innerHTML =
      '<div class="state-card"><p>Không tìm thấy sự kiện phù hợp.</p></div>';
    return;
  }

  eventGrid.innerHTML = events
    .map((event, index) => {
      const date = new Date(event.startsAt);
      const sold = event.capacity - event.availableTickets;
      const soldPercent = event.capacity
        ? Math.max(0, Math.min(100, (sold / event.capacity) * 100))
        : 100;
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
    })
    .join("");
}

function openBooking(eventId) {
  const event =
    state.events.find((item) => item.id === eventId) ||
    (state.selectedEvent?.id === eventId ? state.selectedEvent : null);
  if (!event) return;

  state.selectedEvent = event;
  document.getElementById("booking-event-id").value = event.id;
  document.getElementById("dialog-event-name").textContent = event.name;
  document.getElementById("dialog-event-info").textContent =
    `${formatDate(event.startsAt)} · Còn ${event.availableTickets} vé`;
  document.getElementById("booking-quantity").max = String(
    Math.min(10, event.availableTickets),
  );
  document.getElementById("booking-error").classList.add("hidden");
  bookingDialog.showModal();
  document.getElementById("booking-user").focus();
}

const posterImages = {
  "11111111-1111-1111-1111-111111111111": "/blackpink-exhibition.png",
  "22222222-2222-2222-2222-222222222222": "/poster-coldplay-final.png",
  "33333333-3333-3333-3333-333333333333": "/poster-bts-final.png",
  "44444444-4444-4444-4444-444444444444": "/hoi-lang-haha.png",
  "55555555-5555-5555-5555-555555555555": "/y-fest-concert.png",
};

async function openEventDetail(eventId) {
  document
    .querySelectorAll(".poster-carousel, .hero, .upcoming-section")
    .forEach((element) => element.classList.add("hidden"));
  document
    .querySelectorAll(".view")
    .forEach((view) => view.classList.remove("active"));
  document.getElementById("event-detail-view").classList.add("active");

  const detailContent = document.getElementById("event-detail-content");
  detailContent.innerHTML =
    '<div class="state-card"><span class="spinner"></span><p>Đang tải chi tiết...</p></div>';

  if (location.hash !== `#event/${eventId}`)
    history.pushState({}, "", `#event/${eventId}`);
  window.scrollTo({ top: 0, behavior: "smooth" });

  try {
    const event = await apiFetch(`/events/${eventId}`);
    state.selectedEvent = event;
    const soldOut = event.availableTickets <= 0;
    const startsAt = new Date(event.startsAt);
    const timeRange = `${startsAt.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit", hour12: false })} - 22:00`;
    const dateText = startsAt.toLocaleDateString("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
    const locationText =
      event.id === "11111111-1111-1111-1111-111111111111"
        ? "SECC, Số 799 Nguyễn Văn Linh, Quận 7"
        : event.id === "22222222-2222-2222-2222-222222222222"
          ? "Nhà Thi Đấu Quân Khu 7"
          : event.id === "33333333-3333-3333-3333-333333333333"
            ? "Trung tâm Hội nghị Quốc gia"
            : event.id === "55555555-5555-5555-5555-555555555555"
              ? "Quảng trường Ngọ Môn, Đại Nội Huế"
              : "Nhà Thi Đấu Tân Bình, 448 Hoàng Văn Thụ";
    const posterFitClass =
      event.id === "44444444-4444-4444-4444-444444444444" ||
      event.id === "55555555-5555-5555-5555-555555555555"
        ? "event-detail-poster-full"
        : "event-detail-poster-person";
    detailContent.innerHTML = `
      <div class="event-detail-info">
        <h1 id="event-detail-name">${escapeHtml(event.name)}</h1>
        <div class="event-detail-meta">
          <span class="event-detail-meta-row">
            <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18"/></svg>
            <strong>${timeRange}, ${dateText}</strong>
          </span>
          <span class="event-detail-meta-row">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></svg>
            <span><strong>${escapeHtml(locationText)}</strong><small>${escapeHtml(locationText)}</small></span>
          </span>
        </div>
        <div class="event-detail-divider"></div>
        <div class="event-detail-purchase">
          <p>Giá từ <strong>${soldOut ? "Hết vé" : "800.000 đ"}</strong></p>
          <button class="event-detail-buy" type="button" data-detail-book="${event.id}" ${soldOut ? "disabled" : ""}>
            ${soldOut ? "Đã hết vé" : "Mua vé ngay"}
          </button>
        </div>
      </div>
      <div class="event-detail-poster ${posterFitClass}">
        <img src="${posterImages[event.id] || "/blackpink-exhibition.png"}" alt="${escapeHtml(event.name)}">
      </div>`;
  } catch (error) {
    detailContent.innerHTML = `<div class="state-card"><p>Không thể tải chi tiết sự kiện: ${escapeHtml(error.message)}</p></div>`;
  }
}

document.getElementById("event-detail-back").addEventListener("click", () => {
  document
    .querySelectorAll(".poster-carousel, .hero, .upcoming-section")
    .forEach((element) => element.classList.remove("hidden"));
  switchView("events");
});

document
  .getElementById("event-detail-content")
  .addEventListener("click", (event) => {
    const button = event.target.closest("[data-detail-book]");
    if (button) openBooking(button.dataset.detailBook);
  });

document.getElementById("event-search").addEventListener("input", (event) => {
  const query = event.target.value.trim().toLowerCase();
  const filtered = state.events.filter(
    (item) =>
      item.name.toLowerCase().includes(query) ||
      item.description.toLowerCase().includes(query),
  );
  renderEvents(filtered);
});

eventGrid.addEventListener("click", (event) => {
  const button = event.target.closest("[data-book]");
  if (button) openBooking(button.dataset.book);
});

document
  .querySelector(".dialog-close")
  .addEventListener("click", () => bookingDialog.close());

document
  .getElementById("booking-form")
  .addEventListener("submit", async (event) => {
    event.preventDefault();
    const submitButton = event.currentTarget.querySelector(
      "button[type='submit']",
    );
    const errorElement = document.getElementById("booking-error");
    submitButton.disabled = true;

    const payload = {
      eventId: document.getElementById("booking-event-id").value,
      userId: document.getElementById("booking-user").value.trim(),
      quantity: Number(document.getElementById("booking-quantity").value),
    };

    try {
      const booking = await apiFetch("/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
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
    const bookings = await apiFetch(
      `/users/${encodeURIComponent(userId)}/bookings`,
    );
    renderBookings(bookings);
  } catch (error) {
    bookingList.innerHTML = `<div class="state-card"><p>${escapeHtml(error.message)}</p></div>`;
  } finally {
    bookingsLoading.classList.add("hidden");
  }
}

async function renderBookings(bookings) {
  if (!bookings.length) {
    bookingList.innerHTML =
      '<div class="state-card"><p>Người dùng này chưa có vé nào.</p></div>';
    return;
  }

  const eventLookup = new Map(state.events.map((event) => [event.id, event]));
  const missingEvents = [
    ...new Set(bookings.map((booking) => booking.eventId)),
  ].filter((id) => !eventLookup.has(id));

  if (missingEvents.length) {
    await Promise.all(
      missingEvents.map(async (id) => {
        try {
          const event = await apiFetch(`/events/${id}`);
          eventLookup.set(id, event);
        } catch {
          eventLookup.set(id, null);
        }
      }),
    );
  }

  bookingList.innerHTML = bookings
    .map((booking) => {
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
    })
    .join("");

  if (bookings.some((booking) => statusClass(booking.status) === "pending")) {
    window.clearTimeout(renderBookings.pollTimer);
    renderBookings.pollTimer = window.setTimeout(() => {
      const userId = document.getElementById("lookup-user").value.trim();
      if (userId) lookupBookings(userId);
    }, 3000);
  }
}

document.getElementById("lookup-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const userId = document.getElementById("lookup-user").value.trim();
  if (userId) lookupBookings(userId);
});

function switchView(viewName) {
  document
    .querySelectorAll(".view")
    .forEach((view) => view.classList.remove("active"));
  document
    .querySelectorAll(".poster-carousel, .hero, .upcoming-section")
    .forEach((element) => element.classList.remove("hidden"));
  document
    .querySelectorAll(".nav-link")
    .forEach((link) => link.classList.remove("active"));
  document
    .querySelectorAll(".category-scroll [data-view]")
    .forEach((link) => link.classList.remove("active"));
  document
    .querySelectorAll(".category-scroll [data-service]")
    .forEach((link) => link.classList.remove("active"));
  document.getElementById(`${viewName}-view`).classList.add("active");
  const matchingLink = document.querySelector(`[data-view="${viewName}"]`);
  if (matchingLink) matchingLink.classList.add("active");
  if (location.hash !== `#${viewName}`)
    history.pushState({}, "", `#${viewName}`);
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function switchService(serviceName) {
  document
    .querySelectorAll(".view")
    .forEach((view) => view.classList.remove("active"));
  document
    .querySelectorAll(".nav-link")
    .forEach((link) => link.classList.remove("active"));
  document
    .querySelectorAll(
      ".category-scroll [data-view], .category-scroll [data-service]",
    )
    .forEach((link) => {
      link.classList.remove("active");
    });

  document.getElementById("service-view").classList.add("active");
  document.getElementById("service-heading").textContent = serviceName;
  const config = serviceConfigs[serviceName] || serviceConfigs["Thêm"];
  document.getElementById("service-description").textContent =
    config.description;

  document
    .querySelector(`[data-service="${CSS.escape(serviceName)}"]`)
    ?.classList.add("active");
  const fields = config.fields
    .map(
      ([label, type, placeholder], index) => `
    <label>${escapeHtml(label)}
      <input type="${type}" ${type === "number" ? 'min="1"' : ""} value="${escapeHtml(placeholder && type === "number" ? placeholder : "")}" placeholder="${escapeHtml(type === "text" ? placeholder : "")}" ${index === 0 ? "required" : ""}>
    </label>`,
    )
    .join("");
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

  document
    .getElementById("service-search-form")
    .addEventListener("submit", (event) => {
      event.preventDefault();
      showToast(`Đang tìm dịch vụ ${serviceName}`);
    });

  const serviceSlug = Object.entries(serviceSlugs).find(
    ([, name]) => name === serviceName,
  )?.[0];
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
  them: "Thêm",
};

function routeFromHash() {
  const hash = location.hash.replace("#", "");
  if (hash.startsWith("event/")) {
    openEventDetail(hash.slice("event/".length));
  } else if (serviceSlugs[hash]) {
    switchService(serviceSlugs[hash]);
  } else if (hash === "bookings") {
    switchView("bookings");
  } else if (!hash || hash === "events") {
    switchView("events");
  }
}

document.querySelectorAll(".nav-link").forEach((link) => {
  link.addEventListener("click", () => switchView(link.dataset.view));
});

document.querySelectorAll("[data-upcoming-tab]").forEach((tab) => {
  tab.addEventListener("click", () => {
    document.querySelectorAll("[data-upcoming-tab]").forEach((item) => {
      item.classList.toggle("active", item === tab);
      item.setAttribute("aria-selected", item === tab ? "true" : "false");
    });

    const isNowOpen = tab.dataset.upcomingTab === "now";
    document.querySelectorAll(".upcoming-badge").forEach((badge) => {
      badge.textContent = isNowOpen ? "★ MỚI MỞ BÁN ★" : "★ SẮP MỞ BÁN ★";
    });
  });
});

const posterTrack = document.getElementById("poster-track");
const originalPosterSlides = Array.from(
  posterTrack.querySelectorAll(".poster-slide"),
);

if (originalPosterSlides.length > 1) {
  let posterIndex = 0;
  let posterAutoplayTimer;
  let posterMoveTimer;
  let isPosterMoving = false;

  const jumpToPoster = (index) => {
    posterIndex = index;
    posterTrack.scrollTo({
      left: posterTrack.clientWidth * posterIndex,
      behavior: "auto",
    });
  };

  const movePoster = (direction) => {
    isPosterMoving = true;
    window.clearTimeout(posterMoveTimer);
    const slideCount = originalPosterSlides.length;

    const wrappedToFirst = direction > 0 && posterIndex === slideCount - 1;
    const wrappedToLast = direction < 0 && posterIndex === 0;

    posterIndex = (posterIndex + direction + slideCount) % slideCount;
    posterTrack.scrollTo({
      left: posterTrack.clientWidth * posterIndex,
      behavior: wrappedToFirst || wrappedToLast ? "auto" : "smooth",
    });
    posterMoveTimer = window.setTimeout(() => {
      isPosterMoving = false;
      posterTrack.scrollTo({
        left: posterTrack.clientWidth * posterIndex,
        behavior: "auto",
      });
    }, 500);
  };

  const stopPosterAutoplay = () => {
    window.clearInterval(posterAutoplayTimer);
  };

  const startPosterAutoplay = () => {
    stopPosterAutoplay();
    posterAutoplayTimer = window.setInterval(() => movePoster(1), 4000);
  };

  jumpToPoster(0);
  startPosterAutoplay();

  document.querySelectorAll("[data-poster-direction]").forEach((button) => {
    button.addEventListener("click", () => {
      movePoster(Number(button.dataset.posterDirection));
      startPosterAutoplay();
    });
  });

  let posterScrollTimer;
  posterTrack.addEventListener("scroll", () => {
    if (isPosterMoving) return;
    window.clearTimeout(posterScrollTimer);
    posterScrollTimer = window.setTimeout(() => {
      posterIndex = Math.round(
        posterTrack.scrollLeft / posterTrack.clientWidth,
      ) % originalPosterSlides.length;
    }, 120);
  });

  posterTrack.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      movePoster(-1);
      startPosterAutoplay();
    }
    if (event.key === "ArrowRight") {
      event.preventDefault();
      movePoster(1);
      startPosterAutoplay();
    }
  });

  posterTrack.addEventListener("mouseenter", stopPosterAutoplay);
  posterTrack.addEventListener("mouseleave", startPosterAutoplay);
  posterTrack.addEventListener("focusin", stopPosterAutoplay);
  posterTrack.addEventListener("focusout", startPosterAutoplay);

  posterTrack.addEventListener("click", (event) => {
    const poster = event.target.closest("[data-event-detail]");
    if (poster) openEventDetail(poster.dataset.eventDetail);
  });

  window.addEventListener("resize", () => {
    jumpToPoster(posterIndex);
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stopPosterAutoplay();
    else startPosterAutoplay();
  });
} else {
  document.querySelectorAll("[data-poster-direction]").forEach((button) => {
    button.addEventListener("click", () => {
      posterTrack.scrollBy({
        left: posterTrack.clientWidth * Number(button.dataset.posterDirection),
        behavior: "smooth",
      });
    });
  });
}

document.querySelectorAll(".category-scroll [data-view]").forEach((link) => {
  link.addEventListener("click", () => switchView(link.dataset.view));
});

document.querySelectorAll(".category-scroll [data-service]").forEach((link) => {
  link.addEventListener("click", () => switchService(link.dataset.service));
});

window.addEventListener("popstate", routeFromHash);
window.addEventListener("hashchange", routeFromHash);

routeFromHash();
loadEvents();
