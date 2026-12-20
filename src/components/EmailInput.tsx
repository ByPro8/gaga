import type { FieldValues, Path, UseFormRegister } from "react-hook-form";

interface EmailInputProps<T extends FieldValues> {
  id: Path<T>;
  label: string;
  placeholder: string;
  register: UseFormRegister<T>;
  errorMessage?: string;
  variant?: "box" | "underline";
}

export default function EmailInput<T extends FieldValues>({
  id,
  label,
  placeholder,
  register,
  errorMessage,
  variant = "box",
}: EmailInputProps<T>) {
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
      <input
        id={id}
        type="email"
        autoComplete="email"
        placeholder={placeholder}
        {...register(id, {
          required: "Email address is required",
          pattern: {
            value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
            message: "Please enter a valid email address",
          },
        })}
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
