const Avatar = ({ src, name, size = "md" }) => {
  const sizeClasses = {
    sm: "w-8 h-8 text-xs",
    md: "w-12 h-12 text-base",
    lg: "w-24 h-24 text-xl"
  };

  // Extract initial for fallback
  const initial = name ? name.charAt(0).toUpperCase() : "?";

  return (
    <div className={`relative inline-flex items-center justify-center overflow-hidden bg-gray-200 rounded-full ${sizeClasses[size]}`}>
      {src ? (
        <img 
          className="object-cover w-full h-full" 
          src={src} 
          alt={name || "User Avatar"} 
          onError={(e) => { e.target.src = ""; }} // Trigger fallback on error
        />
      ) : (
        <span className="font-medium text-gray-600">{initial}</span>
      )}
    </div>
  );
};