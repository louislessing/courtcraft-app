'use client';

import NavigationExpertWidget from '@/components/NavigationExpertWidget';

// Render the navigation expert in `inline` mode so the actual chat panel fills
// the drawer body. Without this, the widget would mount as a floating viewport
// bubble outside the drawer and the drawer body would be empty.

export default function NavigationExpertDrawer() {
  return (
    <div className="drawer-tool-wrapper" style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <NavigationExpertWidget inline />
    </div>
  );
}
