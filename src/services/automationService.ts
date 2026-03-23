
import { Transaction } from '../../types';

/**
 * Service to handle integrations with n8n automation workflows.
 */
export const triggerN8nWorkflow = async (transaction: Transaction, action: string, analystName: string) => {
  const webhookUrl = import.meta.env.VITE_N8N_WEBHOOK_URL;
  
  if (!webhookUrl) {
    console.warn('n8n Webhook URL not configured. Automation skipped.');
    return { success: false, message: 'Webhook URL not configured' };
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
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    return { success: true, message: 'Workflow triggered successfully' };
  } catch (error) {
    console.error('Failed to trigger n8n workflow:', error);
    return { success: false, message: error instanceof Error ? error.message : 'Unknown error' };
  }
};
