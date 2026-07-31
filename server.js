const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');
const nodemailer = require('nodemailer');
require('dotenv').config();

const app = express();

// Middleware para aceptar conexiones de Angular y leer JSONs
app.use(cors());
app.use(express.json());

// Configuración del servicio de correo con Nodemailer (Brevo SMTP)
const transporter = nodemailer.createTransport({
    host: 'smtp-relay.brevo.com',
    port: 587,
    secure: false, // usa STARTTLS en el puerto 587
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
    }
});

// Configuración de la conexión con MySQL
const db = mysql.createConnection({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME
});

// Comprobar la conexión a la Base de Datos
db.connect((err) => {
    if (err) {
        console.error('❌ Error conectando a MySQL:', err.message);
        return;
    }
    console.log('🚀 Conectado con éxito a la base de datos anea_shop');
});


// ==========================================
// RUTAS DE DONACIONES (WEB Y PANEL ADMIN)
// ==========================================

// 1. Guardar la donación tras aprobarse el pago en PayPal y enviar correos
app.post('/api/donaciones/completar', async (req, res) => {
    const { id_paypal, nombre, email, telefono, importe } = req.body;

    const query = `
        INSERT INTO donaciones (id_paypal, nombre_cliente, email_cliente, telefono, importe, estado) 
        VALUES (?, ?, ?, ?, ?, 'Completado')
    `;

    db.query(query, [id_paypal, nombre, email, telefono, importe], async (err, result) => {
        if (err) {
            console.error('❌ Error al guardar la donación en MySQL:', err);
            return res.status(500).json({ success: false, error: 'No se pudo registrar la donación' });
        }

        const idDonacionGenerada = result.insertId;
        console.log(`✅ Donación guardada. ID asignado: ${idDonacionGenerada}`);

        // --- CORREO 1: AGRADECIMIENTO AL DONANTE ---
        const opcionesCorreoDonante = {
            from: '"ANEA Ecología" <aneaecologista@gmail.com>',
            to: email,
            subject: `💚 ¡Muchas gracias por tu donación, ${nombre}! - ANEA`,
            html: `
            <!DOCTYPE html>
            <html>
            <head><meta charset="utf-8"></head>
            <body style="font-family: Arial, sans-serif; background-color: #f8fafc; margin: 0; padding: 20px;">
                <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 12px; overflow: hidden; border: 1px solid #e2e8f0; box-shadow: 0 4px 6px rgba(0,0,0,0.05);">
                
                <div style="background-color: #1D3B2B; color: #ffffff; padding: 24px; text-align: center;">
                    <h1 style="margin: 0; font-size: 24px; letter-spacing: 2px;">ANEA</h1>
                    <p style="margin: 6px 0 0 0; font-size: 14px; color: #A3B18A;">Conservación y desarrollo sostenible</p>
                </div>

                <div style="padding: 30px;">
                    <h2 style="color: #1D3B2B; font-size: 20px; margin-top: 0;">¡Mil gracias, ${nombre}!</h2>
                    <p style="color: #475569; font-size: 15px; line-height: 1.6;">
                    Hemos recibido correctamente tu aportación económica. Gracias a personas como tú, podemos seguir adelante con nuestros proyectos de conservación y reforestación.
                    </p>

                    <div style="background-color: #f1f5f9; border-radius: 8px; padding: 15px; margin: 20px 0;">
                        <p style="margin: 4px 0; font-size: 14px; color: #334155;"><strong>Referencia de donación:</strong> #DONACION-${idDonacionGenerada}</p>
                        <p style="margin: 4px 0; font-size: 14px; color: #334155;"><strong>ID Transacción PayPal:</strong> ${id_paypal}</p>
                        <p style="margin: 4px 0; font-size: 14px; color: #334155;"><strong>Importe aportado:</strong> <span style="color: #2d6a4f; font-weight: bold;">${Number(importe).toFixed(2)} €</span></p>
                    </div>

                    <p style="color: #475569; font-size: 14px; line-height: 1.5;">
                    Este correo sirve como justificante de tu aportación. Si necesitas certificado de donación para deducciones fiscales, puedes ponerte en contacto respondiendo a este mensaje.
                    </p>
                </div>

                <div style="background-color: #f1f5f9; padding: 16px; text-align: center; font-size: 12px; color: #64748b; border-top: 1px solid #e2e8f0;">
                    <p style="margin: 0;">Asociación Naturalista de Entorno Abierto (ANEA).</p>
                </div>

                </div>
            </body>
            </html>
            `
        };

        // --- CORREO 2: AVISO INTERNO PARA ANEA ---
        const opcionesCorreoInterno = {
            from: '"Notificaciones Anea" <aneaecologista@gmail.com>',
            to: 'aneaecologista@gmail.com',
            subject: `💰 NUEVA DONACIÓN RECIBIDA - ${Number(importe).toFixed(2)} €`,
            html: `
            <!DOCTYPE html>
            <html>
            <head><meta charset="utf-8"></head>
            <body style="font-family: Arial, sans-serif; background-color: #f1f5f9; padding: 20px;">
                <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 8px; padding: 24px; border: 1px solid #cbd5e1;">
                    <h2 style="color: #1D3B2B; margin-top: 0;">🌱 ¡Nueva aportación económica!</h2>
                    
                    <p style="font-size: 15px;"><strong>Referencia:</strong> #DONACION-${idDonacionGenerada}</p>
                    <p style="font-size: 15px;"><strong>Importe:</strong> <span style="color: #2d6a4f; font-weight: bold; font-size: 18px;">${Number(importe).toFixed(2)} €</span></p>
                    <p style="font-size: 15px;"><strong>ID PayPal:</strong> ${id_paypal}</p>

                    <hr style="border: 0; border-top: 1px solid #e2e8f0; margin: 20px 0;">

                    <h3 style="color: #1D3B2B;">👤 Datos del Donante:</h3>
                    <ul style="font-size: 14px; color: #334155; line-height: 1.6;">
                        <li><strong>Nombre:</strong> ${nombre}</li>
                        <li><strong>Email:</strong> ${email}</li>
                        <li><strong>Teléfono:</strong> ${telefono || 'No proporcionado'}</li>
                    </ul>
                </div>
            </body>
            </html>
            `
        };

        // Intentamos enviar los correos
        try {
            await transporter.sendMail(opcionesCorreoDonante);
            console.log(`✉️ Correo de agradecimiento enviado al donante: ${email}`);

            await transporter.sendMail(opcionesCorreoInterno);
            console.log(`📩 Notificación interna de donación enviada a aneaecologista@gmail.com`);
        } catch (errEmail) {
            console.error('❌ Error enviando correos de donación:', errEmail);
        }

        // Respondemos a Angular
        res.status(201).json({ 
            success: true, 
            message: 'Donación registrada y correos enviados correctamente',
            donacionId: idDonacionGenerada 
        });
    });
});

// 2. Obtener la lista de donaciones para el Panel de Administración
app.get('/api/admin/donaciones', (req, res) => {
    const query = `SELECT * FROM donaciones ORDER BY id DESC`;
    
    db.query(query, (err, results) => {
        if (err) {
            console.error('❌ Error al obtener las donaciones para administración:', err);
            return res.status(500).json({ error: 'Error al consultar donaciones' });
        }
        res.json(results);
    });
});

// ==========================================
// RUTAS DE PEDIDOS (TIENDA Y PANEL ADMIN)
// ==========================================

// 1. Obtener la lista de pedidos para el Panel de Administración
app.get('/api/admin/pedidos', (req, res) => {
    const query = `SELECT * FROM pedidos ORDER BY id_pedido DESC`;
    
    db.query(query, (err, results) => {
        if (err) {
            console.error('❌ Error al obtener los pedidos para administración:', err);
            return res.status(500).json({ error: 'Error al consultar pedidos' });
        }
        res.json(results);
    });
});

// 2. Cambiar el estado de un pedido (Pendiente / Enviado)
app.put('/api/admin/pedidos/:id/estado', (req, res) => {
    const { id } = req.params;
    const { estado } = req.body;

    const query = `UPDATE pedidos SET estado = ? WHERE id_pedido = ?`;

    db.query(query, [estado, id], (err, result) => {
        if (err) {
            console.error('❌ Error al actualizar el estado del pedido:', err);
            return res.status(500).json({ success: false, error: 'No se pudo actualizar el estado' });
        }
        res.json({ success: true, message: 'Estado actualizado correctamente' });
    });
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
    console.log(`☕ Servidor backend corriendo en el puerto ${PORT}`);
});