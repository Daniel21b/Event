/**
 * Yalem Event Rentals
 * Booking Calendar & Live Booked-Dates Manager
 */

(function() {
    const STORAGE_KEY = 'yalem_booked_dates';
    const ISO_RE = /^\d{4}-\d{2}-\d{2}$/;
    let cachedDates = new Set();
    let loadPromise = null;
    let calendarInstance = null;

    function normalizeToISO(value) {
        if (!value || typeof value !== 'string') return null;
        const trimmed = value.trim();
        if (ISO_RE.test(trimmed)) return trimmed;
        const mdy = trimmed.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
        if (mdy) return `${mdy[3]}-${mdy[1]}-${mdy[2]}`;
        return null;
    }

    function isoToMDY(iso) {
        const parts = iso.split('-');
        if (parts.length !== 3) return iso;
        return `${parts[1]}/${parts[2]}/${parts[0]}`;
    }

    function formatReadableDate(iso) {
        const d = new Date(iso + 'T00:00:00');
        if (isNaN(d.getTime())) return iso;
        return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
    }

    function getLocalDates() {
        try {
            const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
            return Array.isArray(raw) ? raw.filter(d => ISO_RE.test(d)) : [];
        } catch (e) {
            return [];
        }
    }

    async function fetchRemoteDates() {
        // Try Vercel serverless endpoint first (merges Stripe paid bookings + manual blocks)
        try {
            const res = await fetch('/api/booked-dates', { headers: { Accept: 'application/json' } });
            if (res.ok) {
                const contentType = res.headers.get('content-type') || '';
                if (contentType.includes('application/json')) {
                    const data = await res.json();
                    if (Array.isArray(data.bookedDates)) {
                        return data.bookedDates.filter(d => ISO_RE.test(d));
                    }
                }
            }
        } catch (e) {
            // Fall through to static JSON fallback
        }

        // Fallback for static/local hosting
        try {
            const res = await fetch('data/booked-dates.json');
            if (res.ok) {
                const data = await res.json();
                if (Array.isArray(data.bookedDates)) {
                    return data.bookedDates.filter(d => ISO_RE.test(d));
                }
            }
        } catch (e) {
            console.warn('Could not load booked-dates.json:', e);
        }

        return [];
    }

    function load() {
        if (!loadPromise) {
            loadPromise = fetchRemoteDates().then(remote => {
                cachedDates = new Set([...remote, ...getLocalDates()]);
                return cachedDates;
            });
        }
        return loadPromise;
    }

    function isBooked(dateStr) {
        const iso = normalizeToISO(dateStr);
        return iso ? cachedDates.has(iso) : false;
    }

    function addLocal(dateStr) {
        const iso = normalizeToISO(dateStr);
        if (!iso) return;
        cachedDates.add(iso);
        const local = new Set(getLocalDates());
        local.add(iso);
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(local)));
        } catch (e) {
            // Ignore storage errors
        }
        if (calendarInstance) {
            refreshCalendarEvents(calendarInstance);
        }
    }

    function buildCalendarEvents() {
        const events = [];
        cachedDates.forEach(iso => {
            events.push({
                start: iso,
                allDay: true,
                display: 'background',
                backgroundColor: 'rgba(214, 69, 69, 0.14)',
                classNames: ['fc-bg-booked']
            });
            events.push({
                title: 'Booked',
                start: iso,
                allDay: true,
                backgroundColor: '#d64545',
                borderColor: '#d64545',
                textColor: '#ffffff',
                classNames: ['fc-event-booked']
            });
        });
        return events;
    }

    function refreshCalendarEvents(calendar) {
        calendar.getEvents().forEach(ev => ev.remove());
        buildCalendarEvents().forEach(ev => calendar.addEvent(ev));
        calendar.render();
    }

    window.YalemBookedDates = {
        load,
        isBooked,
        addLocal,
        normalizeToISO,
        formatReadableDate,
        getAll: () => Array.from(cachedDates).sort()
    };

    document.addEventListener('DOMContentLoaded', function() {
        initBookingCalendar();
    });

    async function initBookingCalendar() {
        const calendarEl = document.getElementById('booking-calendar');
        if (!calendarEl || typeof FullCalendar === 'undefined') return;

        await load();

        const eventDateInput = document.getElementById('event-date');
        let selectedISO = null;

        // Status banner for booked-date click feedback
        const statusEl = document.createElement('div');
        statusEl.className = 'calendar-status';
        statusEl.setAttribute('role', 'status');
        statusEl.setAttribute('aria-live', 'polite');
        statusEl.style.display = 'none';
        calendarEl.parentNode.insertBefore(statusEl, calendarEl.nextSibling);

        function showCalendarStatus(message, type) {
            statusEl.textContent = message;
            statusEl.className = `calendar-status calendar-status-${type}`;
            statusEl.style.display = 'block';
        }

        function clearCalendarStatus() {
            statusEl.style.display = 'none';
            statusEl.textContent = '';
        }

        function highlightSelectedDay(iso) {
            calendarEl.querySelectorAll('.fc-day-selected-user').forEach(el => {
                el.classList.remove('fc-day-selected-user');
            });
            if (!iso) return;
            const cell = calendarEl.querySelector(`.fc-daygrid-day[data-date="${iso}"]`);
            if (cell) cell.classList.add('fc-day-selected-user');
        }

        calendarInstance = new FullCalendar.Calendar(calendarEl, {
            initialView: 'dayGridMonth',
            height: 'auto',
            fixedWeekCount: false,
            headerToolbar: {
                left: 'prev,next',
                center: 'title',
                right: 'today'
            },
            events: buildCalendarEvents(),
            dayCellClassNames: function(arg) {
                const yyyy = arg.date.getFullYear();
                const mm = String(arg.date.getMonth() + 1).padStart(2, '0');
                const dd = String(arg.date.getDate()).padStart(2, '0');
                const iso = `${yyyy}-${mm}-${dd}`;
                const classes = [];
                if (cachedDates.has(iso)) classes.push('fc-day-booked');
                if (selectedISO === iso) classes.push('fc-day-selected-user');
                return classes;
            },
            eventDidMount: function(info) {
                if (info.event.classNames.includes('fc-event-booked')) {
                    info.el.title = 'This date is already booked';
                }
            },
            dateClick: function(info) {
                const iso = info.dateStr;
                const clickedDate = new Date(iso + 'T00:00:00');
                const today = new Date();
                today.setHours(0, 0, 0, 0);

                if (clickedDate < today) {
                    showCalendarStatus('Please choose today or a future date.', 'warning');
                    return;
                }

                if (cachedDates.has(iso)) {
                    showCalendarStatus(`${formatReadableDate(iso)} is already booked. Please choose another available date.`, 'error');
                    return;
                }

                selectedISO = iso;
                highlightSelectedDay(iso);
                showCalendarStatus(`Selected ${formatReadableDate(iso)} — available!`, 'success');

                if (eventDateInput) {
                    eventDateInput.value = isoToMDY(iso);
                    eventDateInput.dispatchEvent(new Event('change', { bubbles: true }));
                }
            },
            datesSet: function() {
                if (selectedISO) {
                    highlightSelectedDay(selectedISO);
                }
            }
        });

        calendarInstance.render();
        addCalendarLegend(calendarEl);

        // Sync manual typing in #event-date back to the calendar
        if (eventDateInput) {
            eventDateInput.addEventListener('change', function() {
                const iso = normalizeToISO(eventDateInput.value);
                if (!iso) {
                    selectedISO = null;
                    highlightSelectedDay(null);
                    clearCalendarStatus();
                    return;
                }
                if (cachedDates.has(iso)) {
                    selectedISO = null;
                    highlightSelectedDay(null);
                    calendarInstance.gotoDate(iso);
                    showCalendarStatus(`${formatReadableDate(iso)} is already booked. Please choose another date.`, 'error');
                } else {
                    selectedISO = iso;
                    calendarInstance.gotoDate(iso);
                    highlightSelectedDay(iso);
                    showCalendarStatus(`Selected ${formatReadableDate(iso)} — available!`, 'success');
                }
            });
        }
    }

    function addCalendarLegend(calendarEl) {
        const legend = document.createElement('div');
        legend.className = 'calendar-legend';
        legend.innerHTML = `
            <div class="legend-item">
                <div class="legend-color legend-available"></div>
                <span>Available</span>
            </div>
            <div class="legend-item">
                <div class="legend-color legend-booked"></div>
                <span>Booked</span>
            </div>
            <div class="legend-item">
                <div class="legend-color legend-selected"></div>
                <span>Selected</span>
            </div>
            <div class="legend-item">
                <div class="legend-color legend-today"></div>
                <span>Today</span>
            </div>
        `;

        calendarEl.parentNode.appendChild(legend);
    }
})();
