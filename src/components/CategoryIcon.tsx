import {
  BookOpen,
  Briefcase,
  Coffee,
  Film,
  Gift,
  HeartPulse,
  Home,
  Microscope,
  Plane,
  Receipt,
  ShoppingBag,
  ShoppingCart,
  Tag,
  Train,
  Utensils,
  Zap,
} from 'lucide-react';

interface CategoryIconProps {
  icon: string;
  className?: string;
  strokeWidth?: number;
}

export function CategoryIcon({ icon, className = 'w-5 h-5', strokeWidth = 1.85 }: CategoryIconProps) {
  switch (icon) {
    case 'utensils':
      return <Utensils className={className} strokeWidth={strokeWidth} />;
    case 'coffee':
      return <Coffee className={className} strokeWidth={strokeWidth} />;
    case 'briefcase':
      return <Briefcase className={className} strokeWidth={strokeWidth} />;
    case 'microscope':
      return <Microscope className={className} strokeWidth={strokeWidth} />;
    case 'train':
      return <Train className={className} strokeWidth={strokeWidth} />;
    case 'shopping-bag':
      return <ShoppingBag className={className} strokeWidth={strokeWidth} />;
    case 'shopping-cart':
      return <ShoppingCart className={className} strokeWidth={strokeWidth} />;
    case 'receipt':
      return <Receipt className={className} strokeWidth={strokeWidth} />;
    case 'film':
      return <Film className={className} strokeWidth={strokeWidth} />;
    case 'book-open':
      return <BookOpen className={className} strokeWidth={strokeWidth} />;
    case 'heart-pulse':
      return <HeartPulse className={className} strokeWidth={strokeWidth} />;
    case 'home':
      return <Home className={className} strokeWidth={strokeWidth} />;
    case 'plane':
      return <Plane className={className} strokeWidth={strokeWidth} />;
    case 'gift':
      return <Gift className={className} strokeWidth={strokeWidth} />;
    case 'zap':
      return <Zap className={className} strokeWidth={strokeWidth} />;
    default:
      return <Tag className={className} strokeWidth={strokeWidth} />;
  }
}
