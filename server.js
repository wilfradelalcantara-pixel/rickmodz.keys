const express = require('express');
const fs = require('fs');
const path = require('path');
const app = express();

app.use(express.json());
app.use(express.static(__dirname));

const DB_FILE = path.join(__dirname, 'keys.json');
const PASSWORD = "rickmodz_admin_2024"; // CONTRASEÑA DE ADMIN

// Leer base de datos
function getDB() {
    if (!fs.existsSync(DB_FILE)) fs.writeFileSync(DB_FILE, '{}');
    return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
}

// Guardar base de datos
function saveDB(data) {
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
}

// --- API PARA GENERAR KEYS ---
app.post('/api/generate', (req, res) => {
    const { password, days } = req.body;
    if (password !== PASSWORD) return res.status(401).json({ error: "Contraseña incorrecta" });

    const db = getDB();
    const newKey = "RICK-" + Math.random().toString(36).substring(2, 10).toUpperCase() + "-" + Math.random().toString(36).substring(2, 10).toUpperCase();
    const hours = (days || 1) * 24;
    
    db[newKey] = { hours: hours, created: Date.now(), used: false };
    saveDB(db);

    res.json({ success: true, key: newKey, hours: hours });
});

// --- API PARA VALIDAR KEYS (CONECTADA A TU SCRIPT LUA) ---
app.post('/api/validate', (req, res) => {
    const { key } = req.body;
    if (!key) return res.json({ valid: false, message: "No se envió key" });

    const db = getDB();
    const keyData = db[key];

    if (!keyData) return res.json({ valid: false, message: "Key no existe" });
    if (keyData.used) return res.json({ valid: false, message: "Key ya usada" });

    // Calcular si expiró
    const timePassedMs = Date.now() - keyData.created;
    const maxMs = keyData.hours * 60 * 60 * 1000;
    if (timePassedMs > maxMs) return res.json({ valid: false, message: "Key expirada" });

    // Key válida
    res.json({ valid: true, message: "Key válida", hours: keyData.hours });
});

// --- API PARA OFUSCAR LUA ---
app.post('/api/obfuscate', (req, res) => {
    const { code } = req.body;
    if (!code) return res.status(400).json({ error: "No hay código" });

    // Ofuscador básico: Minificar, encriptar strings y codificar en Base64
    // (Para protección real usa Xeno o Prometheus, pero esto funciona para ocultar)
    let minified = code.replace(/--\[\[[\s\S]*?\]\]/g, '') // Remover comentarios largos
                        .replace(/--.*/g, '')               // Remover comentarios cortos
                        .replace(/\s+/g, ' ');              // Remover espacios
    
    // Encriptar a hexadecimal
    let hexEncoded = "";
    for (let i = 0; i < minified.length; i++) {
        hexEncoded += "\\" + minified.charCodeAt(i);
    }

    const finalScript = `local a="${hexEncoded}" local b="" for i=1,#a do b=b..string.char(a:byte(i)) end loadstring(b)()`;
    const base64 = Buffer.from(finalScript).toString('base64');
    const loadstringWrapper = `loadstring(game:HttpGet("data:text/plain;base64,${base64}"))()`;

    res.json({ success: true, obfuscated: loadstringWrapper });
});

// Iniciar servidor
app.listen(3000, () => {
    console.log("Servidor RickModz corriendo en http://localhost:3000");
});