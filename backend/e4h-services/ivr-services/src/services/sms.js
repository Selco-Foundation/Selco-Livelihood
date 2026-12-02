const plivo = require('plivo');
const { pool } = require('../db');

const client = new plivo.Client(process.env.PLIVO_AUTH_ID, process.env.PLIVO_AUTH_TOKEN);

async function sendTicketSms({ callId, phoneNumber, setuTicketId }) {
    let status = 'SENT';
    let failureReason = null;

    try {
        await client.messages.create(
            process.env.PLIVO_NUMBER,
            phoneNumber,
            `Setu4Livelihood: Your issue has been registered successfully. Your ticket ID is ${setuTicketId}. We will update you on the status.`
        );
    } catch (err) {
        status = 'FAILED';
        failureReason = err.message || String(err);
    }

    await pool.query(
        `INSERT INTO sms_logs (call_id, phone_number, setu_ticket_id, status, sent_at, failure_reason)
         VALUES ($1, $2, $3, $4, now(), $5)`,
        [callId, phoneNumber, setuTicketId, status, failureReason]
    );

    return status === 'SENT';
}

module.exports = { sendTicketSms };
