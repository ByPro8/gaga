import type { FieldValues, Path, UseFormRegister } from "react-hook-form";

interface TextAreaProps<T extends FieldValues> {
  id: Path<T>;
  label: string;
  placeholder: string;
  rows: number;
  register: UseFormRegister<T>;
  errorMessage?: string;
  variant?: "box" | "underline";
}

export default function TextArea<T extends FieldValues>({
  id,
  label,
  placeholder,
  rows,
  register,
  errorMessage,
  variant = "box",
}: TextAreaProps<T>) {
  const isUnderline = variant === "underline";

  return (
    <div className="w-full">
      <label
        htmlFor={id}
        className={
          isUnderline
            ? "mb-1 block text-xs uppercase tracking-[0.16em] text-gray-400 xl2:text-[13px] xl25:text-[15px] xxl:text-[18px]"
            : "mb-1.5 block text-sm text-gray-500 xl2:text-[16px] xl25:text-[18px] xxl:text-[22px]"
        }
      >
        {label}
      </label>
      <textarea
        id={id}
        rows={rows}
        placeholder={placeholder}
        {...register(id, { required: "Please write a message" })}
        className={`${
          isUnderline
            ? "w-full rounded-none border-0 border-b bg-transparent px-0 py-2.5 text-base text-gray-700 placeholder:text-gray-300 transition-colors duration-200 focus:border-gaga focus:outline-none xl2:text-[18px] xl25:text-[20px] xxl:text-[24px]"
            : "w-full rounded border bg-white px-3.5 py-3 text-base text-gray-700 placeholder:text-gray-300 transition-colors duration-200 focus:border-gaga focus:outline-none xl2:px-4 xl2:py-3.5 xl2:text-[18px] xl25:text-[20px] xxl:text-[24px]"
        } ${errorMessage ? "border-red-400" : "border-gray-200"}`}
      />
      {errorMessage && (
        <p className="mt-1 text-xs text-red-500">{errorMessage}</p>
      )}
    </div>
  );
}
