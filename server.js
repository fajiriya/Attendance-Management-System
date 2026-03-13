const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const { createClient } = require('@supabase/supabase-js');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());

// Supabase Configuration
// Note: We trim whitespace to prevent common issues with .env multiline or spaced values
const supabaseUrl = (process.env.SUPABASE_URL || '').trim();
const supabaseKey = (process.env.SUPABASE_KEY || '').trim();

if (!supabaseUrl || !supabaseKey) {
    console.error("CRITICAL: SUPABASE_URL or SUPABASE_KEY missing in .env");
}

const supabase = createClient(supabaseUrl, supabaseKey);

// Routes
app.get('/api/students', async (req, res) => {
    try {
        const { data, error } = await supabase
            .from('students')
            .select('*')
            .order('name', { ascending: true });

        if (error) throw error;
        res.json(data);
    } catch (err) {
        console.error("GET /api/students error:", err);
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/students', async (req, res) => {
    const { name, id_no } = req.body;
    if (!name) return res.status(400).json({ error: 'Name is required' });

    try {
        const payload = { name };
        if (id_no) payload.id_no = id_no;

        const { data, error } = await supabase
            .from('students')
            .insert([payload])
            .select();

        if (error) throw error;
        res.status(201).json(data[0]);
    } catch (err) {
        console.error("POST /api/students error:", err);
        res.status(500).json({ error: err.message });
    }
});

app.delete('/api/students/:id', async (req, res) => {
    try {
        const { error } = await supabase
            .from('students')
            .delete()
            .eq('id', req.params.id);

        if (error) throw error;
        res.json({ message: 'Student removed' });
    } catch (err) {
        console.error("DELETE /api/students/:id error:", err);
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/attendance/:date', async (req, res) => {
    try {
        const { data, error } = await supabase
            .from('attendance')
            .select('student_id, status')
            .eq('date', req.params.date);

        if (error) throw error;

        const records = {};
        data.forEach(r => records[r.student_id] = r.status);
        res.json(records);
    } catch (err) {
        console.error("GET /api/attendance error:", err);
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/attendance/:date', async (req, res) => {
    const { date } = req.params;
    const { records } = req.body; // { studentId: status }

    try {
        const upsertData = Object.entries(records).map(([studentId, status]) => ({
            student_id: studentId,
            status: status,
            date: date
        }));

        const { error } = await supabase
            .from('attendance')
            .upsert(upsertData, { onConflict: 'student_id, date' });

        if (error) throw error;
        res.json({ message: 'Attendance recorded' });
    } catch (err) {
        console.error("POST /api/attendance error:", err);
        res.status(500).json({ error: err.message });
    }
});

// Auth (Basic)
app.post('/api/login', (req, res) => {
    const { username, password } = req.body;
    if (username === 'admin' && password === '1234') {
        res.json({ token: 'mock-session-token' });
    } else {
        res.status(401).json({ error: 'Invalid credentials' });
    }
});

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
