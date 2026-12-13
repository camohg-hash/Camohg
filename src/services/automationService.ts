
import { Transaction } from '../../types';

/**
 * Service to handle integrations with n8n automation workflows.
 */
export const triggerN8nWorkflow = async (transaction: Transaction, action: string, analystName: string) => {
  const webhookUrl = import.meta.env.VITE_N8N_WEBHOOK_URL;
  
  if (!webhookUrl) {
    console.warn('n8n Webhook URL not configured. Using simulated workflow.');
    // Simulated delay for realism
    await new Promise(resolve => setTimeout(resolve, 1000));
    return { 
      success: true, 
      message: 'SIMULATED: n8n workflow triggered successfully (Local logic only - VITE_N8N_WEBHOOK_URL not set)' 
    };
  }

  try {
    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        event: 'fraud_alert',
        action,
        analyst: analystName,
        timestamp: new Date().toISOString(),
        transaction: {
          id: transaction.id,
          userId: transaction.userId,
          amount: transaction.amount,
          merchant: transaction.merchant,
          location: transaction.location,
          score: transaction.score,
          status: transaction.status,
          ipAddress: transaction.ipAddress,
          device: transaction.device,
        }
      }),
    });

    if (!response.ok) {
      if (response.status === 404) {
        console.warn('n8n Webhook returned 404. Falling back to simulation.');
        return { 
          success: true, 
          message: 'SIMULATED: n8n workflow triggered successfully (Endpoint returned 404, using fallback demo mode)' 
        };
      }
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    return { success: true, message: 'Workflow triggered successfully' };
  } catch (error) {
    console.error('Failed to trigger n8n workflow:', error);
    return { success: false, message: error instanceof Error ? error.message : 'Unknown error' };
  }
};

export interface VelocityNotificationParams {
  breachedTransactions: Transaction[];
  thresholds: { score: number; volume: number; enabled: boolean };
  channel: 'email' | 'slack' | 'both';
  analystName: string;
  breachType: 'SCORE' | 'VOLUME' | 'CRITICAL_SURGE';
  customWebhookUrl?: string;
}

/**
 * Triggers n8n workflow specifically for Activity Velocity threshold breaches.
 * Sends email/Slack payload containing threshold breach telemetry.
 */
export const triggerVelocityThresholdNotification = async ({
  breachedTransactions,
  thresholds,
  channel,
  analystName,
  breachType,
  customWebhookUrl
}: VelocityNotificationParams) => {
  const webhookUrl = customWebhookUrl || import.meta.env.VITE_N8N_WEBHOOK_URL;
  const topBreach = breachedTransactions.sort((a, b) => b.score - a.score)[0];
  const totalBreachedVolume = breachedTransactions.reduce((acc, t) => acc + (t.amount || 0), 0);

  const payload = {
    event: 'VELOCITY_THRESHOLD_BREACH',
    channel,
    breachType,
    timestamp: new Date().toISOString(),
    analyst: analystName,
    thresholds: {
      scoreMarker: thresholds.score,
      volumeMarker: thresholds.volume,
    },
    metrics: {
      breachedCount: breachedTransactions.length,
      totalBreachedVolume,
      highestScore: topBreach ? topBreach.score : 0,
    },
    topOffenders: breachedTransactions.slice(0, 5).map(tx => ({
      id: tx.id,
      merchant: tx.merchant,
      amount: tx.amount,
      score: tx.score,
      location: tx.location,
      userId: tx.userId
    })),
    slackMessage: `🚨 *[SECURITY ALERT] Velocity Threshold Exceeded (${breachType})*\n` +
      `• *Channel Target:* ${channel.toUpperCase()}\n` +
      `• *Breached Count:* ${breachedTransactions.length} txs ($${totalBreachedVolume.toLocaleString()})\n` +
      `• *Configured Marker:* Score >= ${thresholds.score} | Volume >= ${thresholds.volume} txs\n` +
      `• *Top Flagged Merchant:* ${topBreach ? topBreach.merchant : 'N/A'} (Score: ${topBreach ? topBreach.score : 0})\n` +
      `• *Analyst Lead:* ${analystName}\n` +
      `• *Action:* Immediate forensic audit advised.`,
    emailSubject: `[DEFENSE ALERT] Velocity Threshold Breach Detected (${breachedTransactions.length} Txs Flagged)`,
    emailBody: `High Priority Forensic Notification:\n\n` +
      `Activity Velocity Threshold markers were triggered.\n` +
      `Breach Type: ${breachType}\n` +
      `Flagged Transactions: ${breachedTransactions.length}\n` +
      `Cumulative Volume: $${totalBreachedVolume.toLocaleString()}\n` +
      `Risk Marker: ${thresholds.score}\n` +
      `Volume Surge Marker: ${thresholds.volume} txs/window\n\n` +
      `Analyst in Charge: ${analystName}\n` +
      `Timestamp: ${new Date().toUTCString()}`
  };

  if (!webhookUrl) {
    console.warn('n8n Webhook URL not set. Using local simulation for Velocity Notification.');
    await new Promise(resolve => setTimeout(resolve, 800));
    return {
      success: true,
      simulated: true,
      message: `SIMULATED: n8n ${channel.toUpperCase()} alert sent for ${breachedTransactions.length} breached transactions (${breachType})`
    };
  }

  try {
    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      if (response.status === 404) {
        return {
          success: true,
          simulated: true,
          message: `SIMULATED (Webhook 404 Fallback): n8n ${channel.toUpperCase()} alert sent for ${breachedTransactions.length} transactions.`
        };
      }
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    return {
      success: true,
      simulated: false,
      message: `n8n ${channel.toUpperCase()} alert workflow successfully dispatched.`
    };
  } catch (err: any) {
    console.error('n8n Velocity Notification dispatch error:', err);
    return {
      success: false,
      simulated: false,
      message: err.message || 'Failed to dispatch n8n notification'
    };
  }
};

