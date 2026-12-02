const Route=require("../models/route");
const Bus=require("../models/bus");
const Booking=require("../models/booking");
const Review=require("../models/review");

exports.getoneroute = async(req,res) => {
    let departure = req.params.departure;
    let arrival= req.params.arrival;
    let date= req.params.date;

    // console.log(departure,arrival,date)
    let routes=await Route.find().lean().exec();
    let route=routes.find((route)=>{
        return(
            route.departureLocation.name.toLowerCase() ==departure.toLowerCase() &&
            route.arrivalLocation.name.toLowerCase() == arrival.toLowerCase()
        );
    });
    if(!route){
        return res.status(404).json({error:"No route found between these cities"});
    }
    let buses=await Bus.find();
    let matchedbuses=buses.filter((bus)=>{
        return bus.routes.toString()=== route._id.toString();
    })

    const booking =await Booking.find().lean().exec();
    const busidwithseatobj={}
    for (let i=0;i<matchedbuses.length;i++){
        let currentbusseats=[]
        const busbooking=booking.filter((booking)=>{
            return(
                booking.departureDetails.date===date &&
                booking.busId.toString() === matchedbuses[i]._id.toString()
            );
        });
    busbooking.forEach((booking)=>{
        currentbusseats=[...currentbusseats,...booking.seats];
    });
    busidwithseatobj[matchedbuses[i]._id.toString()]=currentbusseats;
    }
    res.send({route:route,matchedBuses:matchedbuses,busidwithseatobj})

};

// GET /route-rating/:departure/:arrival -> { routeId, average, count }
exports.getRouteRating = async (req, res) => {
    const departure = req.params.departure.toLowerCase();
    const arrival = req.params.arrival.toLowerCase();
    const routes = await Route.find().lean().exec();
    const route = routes.find(
        (r) => r.departureLocation.name.toLowerCase() === departure && r.arrivalLocation.name.toLowerCase() === arrival
    );
    if (!route) return res.status(404).json({ error: "Route not found" });
    // Hidden / removed reviews are excluded, so reported reviews no longer affect the average.
    const [agg] = await Review.aggregate([
        { $match: { route: route._id, status: "visible" } },
        { $group: { _id: null, avg: { $avg: "$rating" }, count: { $sum: 1 } } },
    ]);
    res.json({ routeId: route._id, average: agg ? Math.round(agg.avg * 10) / 10 : null, count: agg ? agg.count : 0 });
};
