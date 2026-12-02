const express = require("express");
const router = express.Router();
const routecontroller = require("../controller/route");
const asyncHandler = require("../utils/asyncHandler");

router.get("/routes/:departure/:arrival/:date", asyncHandler(routecontroller.getoneroute));
// Average rating for a city pair; the search page uses it to link to the route reviews page.
router.get("/route-rating/:departure/:arrival", asyncHandler(routecontroller.getRouteRating));

module.exports = router;
