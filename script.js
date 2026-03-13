// State Management
const API_URL = "http://localhost:3000/api";
let students = [];
let attendance = {};
let chart;

// On Load
window.onload = async () => {
    const today = new Date().toISOString().split('T')[0];
    document.getElementById('attendanceDate').value = today;
    await initApp();
};

async function initApp() {
    await fetchStudents();
    await updateDashboard();
}

// Auth Logic
async function login() {
    const user = document.getElementById("username").value;
    const pass = document.getElementById("password").value;

    try {
        const response = await fetch(`${API_URL}/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: user, password: pass })
        });

        if (response.ok) {
            const data = await response.json();
            localStorage.setItem('token', data.token);
            document.getElementById("loginSection").style.display = "none";
            document.getElementById("mainSection").style.display = "grid";
            switchView('dashboard');
        } else {
            alert("Invalid credentials. Try admin/1234");
        }
    } catch (err) {
        console.error("Login error:", err);
        // Fallback for demo if server is down (optional, but good for UX)
        if (user === "admin" && pass === "1234") {
            document.getElementById("loginSection").style.display = "none";
            document.getElementById("mainSection").style.display = "grid";
            switchView('dashboard');
        }
    }
}

function logout() {
    localStorage.removeItem('token');
    document.getElementById("mainSection").style.display = "none";
    document.getElementById("loginSection").style.display = "flex";
}

// Navigation
async function switchView(view) {
    const views = ['dashboardView', 'attendanceView', 'studentsView'];
    views.forEach(v => {
        document.getElementById(v).style.display = v === view + 'View' ? 'block' : 'none';
    });

    document.querySelectorAll('.nav-item').forEach(item => {
        item.classList.remove('active');
        if (item.innerText.toLowerCase().includes(view)) {
            item.classList.add('active');
        }
    });

    if (view === 'attendance') await renderAttendanceList();
    if (view === 'dashboard') await updateDashboard();

    window.scrollTo({ top: 0, behavior: 'smooth' });
}

// Student Management
async function fetchStudents() {
    try {
        const response = await fetch(`${API_URL}/students`);
        students = await response.json();
        renderStudents();
    } catch (err) {
        console.error("Error fetching students:", err);
    }
}

async function addStudent() {
    const idNoInput = document.getElementById("studentIdNo");
    const nameInput = document.getElementById("studentName");
    const id_no = idNoInput ? idNoInput.value.trim() : null;
    const name = nameInput.value.trim();
    if (name === "") return alert("Please enter a student name");

    const payload = { name };
    if (id_no) payload.id_no = id_no;

    try {
        const response = await fetch(`${API_URL}/students`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        if (response.ok) {
            nameInput.value = "";
            if (idNoInput) idNoInput.value = "";
            await fetchStudents();
            alert(`Student "${name}" added successfully!`);
        } else {
            const errorData = await response.json();
            alert(`Error adding student: ${errorData.error || 'Server error'}`);
        }
    } catch (err) {
        console.error("Error adding student:", err);
        alert("Failed to connect to the server. Please ensure the backend is running.");
    }
}

async function deleteStudent(id) {
    if (confirm("Are you sure you want to remove this student?")) {
        try {
            await fetch(`${API_URL}/students/${id}`, { method: 'DELETE' });
            await fetchStudents();
            await updateDashboard();
        } catch (err) {
            console.error("Error deleting student:", err);
        }
    }
}

function renderStudents() {
    const list = document.getElementById("studentList");
    list.innerHTML = "";
    students.forEach(student => {
        const tr = document.createElement("tr");
        const displayId = student.id_no || student.id || '-';
        tr.innerHTML = `
            <td>${displayId}</td>
            <td>${student.name}</td>
            <td style="text-align: right;">
                <button class="btn btn-secondary btn-sm" onclick="deleteStudent('${student.id}')" style="color: var(--danger);">
                    <i data-lucide="trash-2"></i>
                </button>
            </td>
        `;
        list.appendChild(tr);
    });
    lucide.createIcons();
    document.getElementById("totalStudents").innerText = students.length;
}

// Attendance Logic
async function renderAttendanceList() {
    const date = document.getElementById("attendanceDate").value;
    const list = document.getElementById("attendanceList");
    list.innerHTML = "";

    try {
        const response = await fetch(`${API_URL}/attendance/${date}`);
        const dayAttendance = await response.json();

        students.forEach(student => {
            const status = dayAttendance[student.id] || "Pending";
            const tr = document.createElement("tr");

            let statusBadge = `<span class="status-info">${status}</span>`;
            if (status === 'Present') statusBadge = `<span class="status-info status-present">Present</span>`;
            if (status === 'Absent') statusBadge = `<span class="status-info status-absent">Absent</span>`;

            tr.innerHTML = `
                <td>${student.name}</td>
                <td>${statusBadge}</td>
                <td>
                    <div class="mark-btns">
                        <button class="btn btn-success btn-sm" onclick="markAttendance('${student.id}', 'Present')">Present</button>
                        <button class="btn btn-danger btn-sm" onclick="markAttendance('${student.id}', 'Absent')">Absent</button>
                    </div>
                </td>
            `;
            list.appendChild(tr);
        });
    } catch (err) {
        console.error("Error loading attendance:", err);
    }
}

async function markAttendance(studentId, status) {
    const date = document.getElementById("attendanceDate").value;
    const records = { [studentId]: status };

    try {
        await fetch(`${API_URL}/attendance/${date}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ records })
        });
        await renderAttendanceList();
    } catch (err) {
        console.error("Error marking attendance:", err);
    }
}

async function markAllPresent() {
    const date = document.getElementById("attendanceDate").value;
    const records = {};
    students.forEach(s => records[s.id] = 'Present');

    try {
        await fetch(`${API_URL}/attendance/${date}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ records })
        });
        await renderAttendanceList();
    } catch (err) {
        console.error("Error marking all present:", err);
    }
}

async function saveAttendance() {
    alert("Attendance updated successfully!");
    await updateDashboard();
    await switchView('dashboard');
}

// Dashboard & Charts
async function updateDashboard() {
    const today = new Date().toISOString().split('T')[0];

    try {
        const response = await fetch(`${API_URL}/attendance/${today}`);
        const dayData = await response.json();

        let present = 0;
        let absent = 0;

        students.forEach(s => {
            if (dayData[s.id] === 'Present') present++;
            else if (dayData[s.id] === 'Absent') absent++;
        });

        const total = students.length;
        const rate = total === 0 ? 0 : Math.round((present / total) * 100);

        document.getElementById("totalStudents").innerText = total;
        document.getElementById("presentCount").innerText = present;
        document.getElementById("absentCount").innerText = absent;
        document.getElementById("attendancePercent").innerText = rate + "%";

        drawChart();
    } catch (err) {
        console.error("Error updating dashboard:", err);
    }
}

function drawChart() {
    const ctx = document.getElementById('attendanceChart').getContext('2d');
    const labels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
    const data = [85, 92, 78, 95, 88];

    if (chart) chart.destroy();
    chart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                label: 'Attendance %',
                data: data,
                borderColor: '#2563eb',
                backgroundColor: 'rgba(37, 99, 235, 0.1)',
                fill: true,
                tension: 0.4
            }]
        },
        options: {
            responsive: true,
            plugins: { legend: { display: false } },
            scales: { y: { beginAtZero: true, max: 100 } }
        }
    });
}
