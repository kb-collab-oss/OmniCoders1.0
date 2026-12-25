 

async function getRequests(req, res) {
  res.status(501).json({ error: "Fonctionnalité non implémentée" });
}

async function approveRequest(req, res) {
  res.status(501).json({ error: "Fonctionnalité non implémentée" });
}

async function rejectRequest(req, res) {
  res.status(501).json({ error: "Fonctionnalité non implémentée" });
}

 
module.exports = { 
  getRequests, 
  approveRequest, 
  rejectRequest 
};