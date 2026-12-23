import { useEffect, useState } from "react";
import API from "../api/axios";

export const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri"];

export function usePeriods() {
  const [periods, setPeriods] = useState([]);
  useEffect(() => {
    API.get("/timetable/periods").then((r) => setPeriods(r.data.periods)).catch(() => {});
  }, []);
  return [periods, setPeriods];
}
