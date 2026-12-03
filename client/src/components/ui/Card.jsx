import React from 'react';

export function Card({ children, className = '', ...props }) {
  return (
    <div
      className={`rounded-xl border border-slate-200/90 bg-white shadow-xs ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({ children, className = '' }) {
  return <div className={`border-b border-slate-100 px-6 py-4 ${className}`}>{children}</div>;
}

export function CardTitle({ children, className = '' }) {
  return <h3 className={`text-base font-semibold text-slate-900 ${className}`}>{children}</h3>;
}

export function CardDescription({ children, className = '' }) {
  return <p className={`mt-0.5 text-sm text-slate-500 ${className}`}>{children}</p>;
}

export function CardContent({ children, className = '' }) {
  return <div className={`p-6 ${className}`}>{children}</div>;
}

export function CardFooter({ children, className = '' }) {
  return (
    <div className={`border-t border-slate-100 px-6 py-4 bg-slate-50/50 rounded-b-xl ${className}`}>
      {children}
    </div>
  );
}

export default Card;

