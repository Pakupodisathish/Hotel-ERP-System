import { Router } from 'express';
import { apiController } from '../controllers/apiController';

const router = Router();

router.get('/data', (req, res) => apiController.getData(req, res));
router.get('/stock/chain', (req, res) => apiController.getChainStock(req, res));
router.get('/stock/:propertyId', (req, res) => apiController.getPropertyStock(req, res));
router.post('/transactions', (req, res) => apiController.createTransactions(req, res));
router.post('/purchase-requests', (req, res) => apiController.createPurchaseRequest(req, res));
router.post('/purchase-requests/update-status', (req, res) => apiController.updatePurchaseRequestStatus(req, res));
router.post('/purchase-requests/consolidate', (req, res) => apiController.consolidatePurchaseRequests(req, res));
router.post('/pos/order', (req, res) => apiController.posCheckout(req, res));
router.post('/auth/login', (req, res) => apiController.authenticateUser(req, res));

export default router;
