const express = require("express");
const router = express.Router();
const controller = require("../controller/booking");
const asyncHandler = require("../utils/asyncHandler");
const { requireAuth } = require("../middleware/auth");

router.post("/booking", requireAuth, asyncHandler(controller.addbooking));
router.get("/booking/:id", requireAuth, asyncHandler(controller.getBooking));
router.patch("/booking/:id/cancel", requireAuth, asyncHandler(controller.cancelBooking));
// Demo/operator helper: marks a journey as completed so it can be reviewed straight away.
router.patch("/booking/:id/complete", requireAuth, asyncHandler(controller.completeBooking));

module.exports = router;
