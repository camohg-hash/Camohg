import { Transaction, TransactionStatus, ActivityType } from '../../types';
import { encryptTransactionAtRest } from '../lib/security';

export const generateTransaction = (): Transaction => {
  const ids = ['TX-' + Math.random().toString(36).substr(2, 9).toUpperCase()];
  const merchants = ['Amazon.com', 'Netflix', 'Starbucks', 'Apple Store', 'Uber', 'Shell', 'Whole Foods', 'Target', 'Best Buy', 'Steam'];
  const locations = ['San Francisco, CA', 'New York, NY', 'London, UK', 'Tokyo, JP', 'Berlin, DE', 'Sydney, AU'];
  const types = ['e-Commerce', 'PoS', 'Wire Transfer', 'ACH', 'ATM Withdrawal', 'P2P Transfer'];
  
  const merchant = merchants[Math.floor(Math.random() * merchants.length)];
  const location = locations[Math.floor(Math.random() * locations.length)];
  const type = types[Math.floor(Math.random() * types.length)];
  
  // Decide if this transaction has suspicious attributes
  const amount = parseFloat((Math.random() * 6000).toFixed(2));
  const accountAgeDays = Math.floor(Math.random() * 1000);
  
  const isSkimmingRisk = Math.random() < 0.05;
  const isPinCompromised = Math.random() < 0.04;
  const isAfterHours = Math.random() < 0.25;
  const isNetworkAlerted = Math.random() < 0.05;

  let score = 0;
  const reasons: string[] = [];

  // 1. High Volume / Amount Risk
  if (amount > 4500) {
    score += 45;
    reasons.push('High-value transaction limit exceeded (>$4500)');
  } else if (amount > 2500) {
    score += 25;
    reasons.push('Elevated transaction volume (>$2500)');
  }

  // 2. Cross-border Location Risk (Simulating non-domestic)
  const nonDomesticLocations = ['London, UK', 'Tokyo, JP', 'Berlin, DE', 'Sydney, AU'];
  if (nonDomesticLocations.includes(location)) {
    score += 25;
    reasons.push(`Cross-border checkout from ${location}`);
  }

  // 3. High-Risk Channels
  if (type === 'Wire Transfer') {
    score += 20;
    reasons.push('Wire Transfer: physical identity-unlinked channel');
  } else if (type === 'P2P Transfer') {
    score += 15;
    reasons.push('P2P Transfer: high-velocity routing request');
  } else if (type === 'ATM Withdrawal') {
    score += 15;
    reasons.push('ATM Withdrawal: out-of-branch liquidity trigger');
  }

  // 4. New Account / Isolation Risk
  if (accountAgeDays < 60) {
    score += 20;
    reasons.push(`New account risk profile (Age: ${accountAgeDays} days)`);
  }

  // 5. Advanced Security / Heuristics Checks
  if (isSkimmingRisk) {
    score += 40;
    reasons.push('Hardware skimming anomaly flagged by card reader');
  }
  if (isPinCompromised) {
    score += 50;
    reasons.push('Successive invalid PIN retries detected on endpoint');
  }
  if (isAfterHours) {
    score += 15;
    reasons.push('Atypical midnight-to-dawn execution pattern');
  }
  if (isNetworkAlerted) {
    score += 30;
    reasons.push('Origin matches suspicious VPN/Proxy ASN classification');
  }

  // Bound score between 0 and 100
  const finalScore = Math.min(Math.max(score, 0), 100);

  // Set real-time transaction status based on score threshold
  let status: TransactionStatus = TransactionStatus.APPROVED;
  if (finalScore >= 75) {
    status = TransactionStatus.BLOCKED;
  } else if (finalScore >= 50) {
    status = TransactionStatus.FLAGGED;
  }

  const activityType: ActivityType = Math.random() > 0.9 ? 'login' : 'transaction';

  const customerNames = ['Alexander Wright', 'Evelyn Carter', 'Marcus Chen', 'Sophia Martinez', 'Liam O\'Connor', 'Jane Doe', 'Oliver Bennett', 'Amara Okafor', 'Yuki Tanaka', 'Elena Jordan'];
  const banks = ['Chase Bank', 'Bank of America', 'Wells Fargo', 'Citibank', 'HSBC', 'Barclays', 'Santander', 'Deutsche Bank'];
  const channels = ['Web Portal', 'Mobile Application', 'ATM Terminal', 'PoS Terminal', 'Bank Branch'];
  
  const customerName = customerNames[Math.floor(Math.random() * customerNames.length)];
  const bank = banks[Math.floor(Math.random() * banks.length)];
  const channel = channels[Math.floor(Math.random() * channels.length)];
  const accountNumber = 'ACT-' + (Math.floor(Math.random() * 8999999999) + 1000000000);
  
  let fraudType = 'None / Low Risk';
  if (finalScore >= 75) {
    const fraudTypes = ['Identity Theft', 'Account Takeover', 'Synthetic Fraud', 'Card Cloning', 'Phishing Cascade'];
    fraudType = fraudTypes[Math.floor(Math.random() * fraudTypes.length)];
  } else if (finalScore >= 50) {
    const fraudTypes = ['Suspicious Velocity', 'Unusual Location Anomaly', 'First-time High Amount'];
    fraudType = fraudTypes[Math.floor(Math.random() * fraudTypes.length)];
  }
  
  const loginAttempts = finalScore >= 50 ? Math.floor(Math.random() * 4) + 1 : 1;
  const dateStr = new Date().toISOString().split('T')[0];
  const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

  const rawTx: Transaction = {
    id: ids[0],
    userId: 'USER-' + (Math.floor(Math.random() * 8999) + 1000),
    activityType,
    amount,
    merchant,
    merchantType: merchant === 'Shell' ? 'Gas Station' : (merchant === 'Whole Foods' ? 'Groceries' : 'General'),
    location,
    type,
    timestamp: Date.now(),
    card: '**** **** **** ' + (Math.floor(Math.random() * 8999) + 1000),
    score: finalScore,
    reasons,
    status,
    ipAddress: `${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}`,
    geoAccuracy: 5,
    device: Math.random() > 0.5 ? 'Mobile (iPhone)' : 'Desktop (MacBook Pro)',
    os: Math.random() > 0.5 ? 'iOS 15.4' : 'macOS 12.3',
    accountAgeDays,
    isSkimmingRisk,
    isPinCompromised,
    isAfterHours,
    isNetworkAlerted,
    // Augmented user requested features
    accountNumber,
    customerName,
    bank,
    transactionType: type,
    channel,
    fraudType,
    loginAttempts,
    date: dateStr,
    time: timeStr
  };

  return encryptTransactionAtRest(rawTx);
};

export const generateValidTransaction = (): Transaction => {
  const ids = ['TX-' + Math.random().toString(36).substr(2, 9).toUpperCase()];
  const merchants = ['Amazon.com', 'Netflix', 'Starbucks', 'Apple Store', 'Uber', 'Shell', 'Whole Foods', 'Target', 'Best Buy', 'Steam', 'Spotify', 'Chevron', 'Costco', 'McDonalds'];
  const locations = ['San Francisco, CA', 'New York, NY', 'Chicago, IL', 'Austin, TX', 'Seattle, WA', 'Miami, FL', 'Los Angeles, CA'];
  const types = ['e-Commerce', 'PoS', 'ACH', 'ATM Withdrawal'];
  
  const merchant = merchants[Math.floor(Math.random() * merchants.length)];
  const location = locations[Math.floor(Math.random() * locations.length)];
  const type = types[Math.floor(Math.random() * types.length)];
  
  const amount = parseFloat((Math.random() * 245 + 5).toFixed(2));
  const accountAgeDays = Math.floor(Math.random() * 800) + 180;
  
  const finalScore = Math.floor(Math.random() * 15);
  const reasons: string[] = [];
  const status = TransactionStatus.APPROVED;
  const activityType: ActivityType = 'transaction';

  const customerNames = ['Alexander Wright', 'Evelyn Carter', 'Marcus Chen', 'Sophia Martinez', 'Liam O\'Connor', 'Jane Doe', 'Oliver Bennett', 'Amara Okafor', 'Yuki Tanaka', 'Elena Jordan', 'Sarah Jenkins', 'David Patel', 'Michael Chang', 'Emily Watson'];
  const banks = ['Chase Bank', 'Bank of America', 'Wells Fargo', 'Citibank', 'HSBC', 'Barclays'];
  const channels = ['Mobile Application', 'PoS Terminal', 'Web Portal'];
  
  const customerName = customerNames[Math.floor(Math.random() * customerNames.length)];
  const bank = banks[Math.floor(Math.random() * banks.length)];
  const channel = channels[Math.floor(Math.random() * channels.length)];
  const accountNumber = 'ACT-' + (Math.floor(Math.random() * 8999999999) + 1000000000);
  
  const dateStr = new Date().toISOString().split('T')[0];
  const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

  const rawTx: Transaction = {
    id: ids[0],
    userId: 'USER-' + (Math.floor(Math.random() * 8999) + 1000),
    activityType,
    amount,
    merchant,
    merchantType: merchant === 'Shell' || merchant === 'Chevron' ? 'Gas Station' : (merchant === 'Whole Foods' || merchant === 'Costco' ? 'Groceries' : 'General'),
    location,
    type,
    timestamp: Date.now(),
    card: '**** **** **** ' + (Math.floor(Math.random() * 8999) + 1000),
    score: finalScore,
    reasons,
    status,
    ipAddress: `${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}`,
    geoAccuracy: 2,
    device: Math.random() > 0.4 ? 'Mobile (iPhone)' : 'Desktop (MacBook Pro)',
    os: Math.random() > 0.4 ? 'iOS 16.2' : 'macOS 13.1',
    accountAgeDays,
    isSkimmingRisk: false,
    isPinCompromised: false,
    isAfterHours: false,
    isNetworkAlerted: false,
    accountNumber,
    customerName,
    bank,
    transactionType: type,
    channel,
    fraudType: 'None / Low Risk',
    loginAttempts: 1,
    date: dateStr,
    time: timeStr,
    biometrics: {
      typingSpeed: Math.floor(Math.random() * 120) + 180,
      mouseJitter: parseFloat((Math.random() * 0.12 + 0.04).toFixed(3)),
      sessionDuration: Math.floor(Math.random() * 240) + 60
    }
  };

  return encryptTransactionAtRest(rawTx);
};

