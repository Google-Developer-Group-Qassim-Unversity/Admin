"use client";

import * as React from "react";
import { useParams, useRouter } from "next/navigation";

import { TeamTasks } from "@/components/pipeline/team-tasks";
import { TEAMS } from "@/components/pipeline/roles";
import { PipelineGate } from "@/components/pipeline/shared";

export default function TeamTasksPage() {
  const { team } = useParams<{ team: string }>();
  const router = useRouter();
  const known = TEAMS.find((x) => x === team);
  React.useEffect(() => {
    if (!known) router.replace("/pipeline");
  }, [known, router]);
  return (
    <div className="flex w-full max-w-[1180px] flex-col gap-5">
      {known ? <PipelineGate>{(me) => <TeamTasks team={known} me={me} />}</PipelineGate> : null}
    </div>
  );
}
