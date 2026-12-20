"use client";

import { logout } from "@/api/logout";
import { useRouter } from "next/navigation";

export default function Navbar() {
  const router = useRouter();
  const handleLogout = async () => {
    const res = await logout();
    console.log(res);
    router.push("/login");
  };

  return (
    <div className="w-full h-15 flex flex-row border-b border-stone-800">
      <div className="bg-stone-950 w-full h-full flex flex-row justify-end gap-4 p-2 text-lg">
        <button
          className="bg-black border-2 border-[#640000] text-[#640000] font-semibold w-30 transition-colors duration-100 hover:bg-[#640000] hover:text-white"
          onClick={() => {
            router.push("/tournaments");
          }}
        >
          Tournaments
        </button>
        <button
          className="bg-black border-2 border-[#640000] text-[#640000] font-semibold w-30 transition-colors duration-100 hover:bg-[#640000] hover:text-white"
          onClick={handleLogout}
        >
          Logout
        </button>
      </div>
    </div>
  );
}
