import type { Metadata } from "next";
import { JaegerArchive } from "@/components/jaeger-archive";
import "@/components/crimson-typhoon/crimson-typhoon.css";

export const metadata: Metadata = {
  title: "PPDC 机体档案 | 暴风赤红与危险流浪者",
  description: "在网页中旋转、缩放暴风赤红和危险流浪者的三维模型。",
};

export default function CrimsonTyphoonPage() {
  return <JaegerArchive/>;
}
