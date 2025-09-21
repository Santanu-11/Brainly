import { type ReactElement } from 'react'

type Variants = "primary" | "secondary";

interface ButtonProps {
  variant: Variants;
  size: "sm" | "md" | "lg";
  text: string;
  startIcon?: ReactElement;
  endIcon?: ReactElement;
  onClick?: () => void;
  fullWidth?: boolean; 
  loading?: boolean;
}

const variantStyles = {
  "primary" : "bg-purple-600 text-white cursor-pointer",
  "secondary" : "bg-purple-300 text-purple-600 cursor-pointer"
}

const sizeStyles = {
  "sm" : "py-1 px-2",
  "md" : "py-2 px-4",
  "lg" : "py-4 px-6"
} 

const defaultStyles = "rounded-md flex items-center"

const Button = ({ variant, size, text, startIcon, endIcon, onClick, 
                  fullWidth, loading}: ButtonProps) => {
  return(
    <button
              type="button"
              onClick={onClick}
              className={`${variantStyles[variant]} ${defaultStyles} ${sizeStyles[size]} 
                          ${fullWidth ? " w-full flex justify-center items-center" : ""} 
                          ${loading ? "opacity-45 " : ""} ` } disabled={loading}>
                {startIcon && <span className="pr-2">{startIcon}</span>} 
                {text} {endIcon && <span className="pl-2">{endIcon}</span>}
            </button>
  );
}

//<Button variant="primary" size="md" onClick={()=>{}} text={"asd"} />

export default Button
