import Image from "next/image";

type Props = {
  spriteUrl?: string | null;
  name?: string;
};

export default function GlobalBanSlot({ spriteUrl, name }: Props) {
  return (
    <div className="relative h-12 w-12 overflow-hidden border-2 border-black bg-blue-600">
      {spriteUrl && (
        <Image
          src={spriteUrl}
          alt={name ?? ""}
          fill
          sizes="48px"
          className="object-cover"
        />
      )}
    </div>
  );
}
