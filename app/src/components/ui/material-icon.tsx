import { forwardRef, type ForwardRefExoticComponent, type RefAttributes, type PropsWithoutRef } from "react";
import type { SvgIconComponent } from "@mui/icons-material";
import type { SvgIconProps } from "@mui/material/SvgIcon";

export type MaterialIconProps = Omit<SvgIconProps, "color" | "fontSize"> & {
  absoluteStrokeWidth?: boolean;
  color?: string;
  size?: number | string;
  strokeWidth?: number;
};

export type MaterialIcon = ForwardRefExoticComponent<PropsWithoutRef<MaterialIconProps> & RefAttributes<SVGSVGElement>>;

export function createMaterialIcon(Icon: SvgIconComponent, displayName: string): MaterialIcon {
  const Component = forwardRef<SVGSVGElement, MaterialIconProps>(({
    absoluteStrokeWidth: _absoluteStrokeWidth,
    color,
    size = 24,
    strokeWidth: _strokeWidth,
    style,
    ...props
  }, ref) => (
    <Icon
      {...props}
      htmlColor={color}
      ref={ref}
      style={{ ...style, fontSize: typeof size === "number" ? `${size}px` : size }}
    />
  ));
  Component.displayName = displayName;
  return Component;
}
