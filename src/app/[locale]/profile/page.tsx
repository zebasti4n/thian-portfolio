import { ProfilePageContainer } from '@/components/profile/ProfilePageContainer';

export default function ProfilePage() {
    return (
        <div className="container mx-auto py-8 px-4 max-w-5xl">
            <div className="mb-8">
                <h1 className="text-3xl font-bold tracking-tight">Configuración de Perfil</h1>
                <p className="text-muted-foreground mt-2">
                    Gestiona tu información personal, foto de perfil y detalles de cuenta.
                </p>
            </div>

            <ProfilePageContainer />
        </div>
    );
}
