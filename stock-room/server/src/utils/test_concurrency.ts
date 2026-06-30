import { transactionsRepo } from '../repositories';
import { Transaction } from '../types';

async function run() {
  console.log('--- STARTING CONCURRENCY LOCK TEST ---');
  const initialTxs = await transactionsRepo.getAll();
  const initialCount = initialTxs.length;
  console.log(`Initial transaction count: ${initialCount}`);

  const testTxs: Transaction[] = [];
  for (let i = 0; i < 20; i++) {
    testTxs.push({
      id: `TXT-CONC-${Date.now()}-${i}-${Math.floor(Math.random() * 1000)}`,
      timestamp: new Date().toISOString(),
      property: 'Property A',
      ingredient: 'chicken',
      type: 'Receive',
      quantity: 1,
      unit: 'Case',
      converted_quantity: 20000,
      reason: `Concurrency test write #${i}`,
      user: 'Test Runner',
      location: 'store'
    });
  }

  console.log('Sending 20 concurrent write operations to transactionsRepo...');
  // Trigger 20 simultaneous calls to add()
  await Promise.all(testTxs.map(tx => transactionsRepo.add(tx)));

  const finalTxs = await transactionsRepo.getAll();
  const finalCount = finalTxs.length;
  console.log(`Final transaction count: ${finalCount}`);
  
  const expectedCount = initialCount + 20;
  if (finalCount === expectedCount) {
    console.log('✅ SUCCESS: Concurrency check passed! All 20 simultaneous writes were saved correctly without data loss.');
    
    // Cleanup the test transactions
    const cleanTxs = finalTxs.filter(tx => !tx.id.startsWith('TXT-CONC-'));
    await transactionsRepo.saveAll(cleanTxs);
    console.log('Cleaned up concurrency test transactions.');
    process.exit(0);
  } else {
    console.error(`❌ FAIL: Concurrency check failed. Expected ${expectedCount} transactions but found ${finalCount}. Some writes were overwritten!`);
    process.exit(1);
  }
}

run().catch(err => {
  console.error('Test execution failed:', err);
  process.exit(1);
});
