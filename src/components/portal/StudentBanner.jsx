import { useEffect, useState } from "react";
import API from "../../api/axios";

export default function StudentBanner({ student }) {
  const [standing, setStanding] = useState(null);

  useEffect(() => {
    let alive = true;
    setStanding(null);
    API.get(`/students/${student._id}/standing`)
      .then((res) => alive && setStanding(res.data))
      .catch(() => {});
    return () => { alive = false; };
  }, [student._id]);

  return (
    <div className="bg-orange-500 text-white rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 className="text-2xl font-bold">{student.firstName} {student.lastName}</h2>
        <p className="text-xs text-orange-50 mt-1">
          {student.admissionNumber} · {student.class?.name} {student.stream}
          {standing?.classTeacher && ` · Class teacher: ${standing.classTeacher}`}
        </p>
      </div>
      {standing?.position && (
        <div className="text-right">
          <p className="text-2xl font-bold">{standing.position} / {standing.size}</p>
          <p className="text-xs text-orange-50">Class position · {standing.exam}</p>
        </div>
      )}
    </div>
  );
}
