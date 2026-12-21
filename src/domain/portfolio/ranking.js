function snapshot(r){return r.weekly||weeklySnapshots[pilotKey(r)]}
function capOf(r){return r.quarterCap||quarterCaps[pilotKey(r)]}
const {stageNumber,sortRows,selectTwenty,rollingTwenty}=createRankingEngine({snapshot,capOf})
