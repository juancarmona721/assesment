class LoginUserUseCase {
    constructor(userRepository, passwordHasher, tokenGenerator) {
        this.userRepository = userRepository;
        this.passwordHasher = passwordHasher; 
        this.tokenGenerator = tokenGenerator;
    }

    async execute(name, rawPassword) {
        const user = await this.userRepository.findByName(name);
        if (!user) throw new Error('Usuario no encontrado');

        const isValid = await this.passwordHasher.compare(rawPassword, user.password);
        if (!isValid) throw new Error('Contraseña incorrecta');

        const tokens = this.tokenGenerator.generate(user);
        
        return { user, tokens };
    }
}

module.exports = LoginUserUseCase;
