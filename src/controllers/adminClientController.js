import { getClientDetails, listClients } from '../services/adminClientService.js';

export async function listAdminClients(req, res, next) {
  try {
    const data = await listClients(req.query);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function getAdminClientDetails(req, res, next) {
  try {
    const data = await getClientDetails(req.params.id);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}
