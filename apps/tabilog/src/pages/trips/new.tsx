import { TripForm } from "@/components/trip-form";

export default function NewTripPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold">旅行をつくる</h1>
      <TripForm />
    </div>
  );
}
